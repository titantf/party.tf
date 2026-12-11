// The TF2 map a scene stands in: its GLB loaded once per stage, placed so
// the scene's spot is the stage's origin and the spot's facing the stage's
// front (+z), with its sky, its light turned the same way, and its walkable
// floor for putting mercs down on. Another spot of the same map moves the
// map, it does not load it again; another map frees the one before.

import type * as Three from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

import type { Sky } from "./backdrop";
import type { StageKit } from "./kit";
import type { MapLight } from "./lighting";
import { noInk } from "./look";
import { findSpot, type MapInfo, mapFileUrl, mapUrl } from "./maps";
import type { SceneMap } from "./scene-schema";
import { disposeTree, eachMesh, materialsOf } from "./tree";

/** A floor a merc can stand on: a face turned up at least this much. */
const WALKABLE = 0.6;

export interface MapSet {
	/** True while a map stands on the stage. */
	readonly active: boolean;
	dispose: () => void;
	/** How far the map reaches from the stage's origin, in metres; 0 with
	 * no map. */
	readonly extent: number;
	/** The nearest walkable floor along the ray, in stage space, or null. */
	ground: (ray: Three.Raycaster) => [number, number, number] | null;
	/** The map's light in stage space, or null with no map. */
	readonly light: MapLight | null;
	/** Stands the stage in this map at this spot, or in none; answers what
	 * went wrong (the map is then left out) or null. */
	show: (
		where: SceneMap | null,
		maps: readonly MapInfo[],
		onProgress?: (done: number) => void
	) => Promise<string | null>;
	/** The map's sky turned with it, or null. */
	readonly sky: Sky | null;
}

interface Shown {
	gltf: GLTF;
	group: Three.Group;
	id: string;
	info: MapInfo;
	sky: Three.CubeTexture | null;
}

export function createMapSet(
	kit: StageKit,
	scene: Three.Scene,
	load: (
		url: string,
		onProgress?: (event: ProgressEvent) => void
	) => Promise<GLTF>,
	base: string
): MapSet {
	const { THREE } = kit;
	let shown: Shown | null = null;
	let yaw = 0;
	let extent = 0;
	let token = 0;

	function free() {
		if (!shown) {
			return;
		}
		shown.group.removeFromParent();
		disposeTree(THREE, shown.gltf.scene);
		shown.sky?.dispose();
		shown = null;
		extent = 0;
	}

	async function loadMap(
		info: MapInfo,
		onProgress?: (done: number) => void
	): Promise<Shown> {
		const gltf = await load(mapUrl(base, info), (event) => {
			const total = event.total || info.bytes;
			if (total > 0) {
				onProgress?.(Math.min(1, event.loaded / total));
			}
		});
		eachMesh(gltf.scene, (mesh) => {
			for (const material of materialsOf(mesh)) {
				// No ink round the map's walls in the cel look.
				noInk(material);
			}
		});
		const group = new THREE.Group();
		group.name = `map:${info.id}`;
		group.add(gltf.scene);
		const sky = info.sky
			? await new THREE.CubeTextureLoader()
					.loadAsync(info.sky.faces.map((face) => mapFileUrl(base, face)))
					.then((texture) => {
						texture.colorSpace = THREE.SRGBColorSpace;
						return texture;
					})
					.catch(() => null)
			: null;
		return { gltf, group, id: info.id, info, sky };
	}

	/** Turns and moves the map so the spot is the origin, facing +z. */
	function stand(spot: { facing: number; position: [number, number, number] }) {
		if (!shown) {
			return;
		}
		yaw = -spot.facing;
		const at = new THREE.Vector3(...spot.position).applyAxisAngle(
			new THREE.Vector3(0, 1, 0),
			yaw
		);
		shown.group.rotation.set(0, yaw, 0);
		shown.group.position.copy(at.negate());
		shown.group.updateMatrixWorld(true);
		const bounds = new THREE.Box3().setFromObject(shown.group);
		const corners = [bounds.min, bounds.max];
		extent = Math.max(
			...corners.flatMap((corner) => [
				Math.abs(corner.x),
				Math.abs(corner.y),
				Math.abs(corner.z),
			])
		);
	}

	async function show(
		where: SceneMap | null,
		maps: readonly MapInfo[],
		onProgress?: (done: number) => void
	): Promise<string | null> {
		token += 1;
		const mine = token;
		if (!where) {
			free();
			return null;
		}
		const found = findSpot(maps, where);
		if (typeof found === "string") {
			free();
			return found;
		}
		if (shown?.id !== where.id) {
			free();
			try {
				const next = await loadMap(found.info, onProgress);
				if (mine !== token) {
					disposeTree(THREE, next.gltf.scene);
					next.sky?.dispose();
					return null;
				}
				shown = next;
				scene.add(next.group);
			} catch {
				return `The map ${found.info.name} did not load, so the scene plays on its background`;
			}
		}
		stand(found.spot);
		return null;
	}

	return {
		get active() {
			return shown !== null;
		},
		dispose() {
			token += 1;
			free();
		},
		get extent() {
			return extent;
		},
		ground(ray) {
			if (!shown) {
				return null;
			}
			const up = new THREE.Vector3();
			for (const hit of ray.intersectObject(shown.group, true)) {
				if (!hit.face) {
					continue;
				}
				up.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
				if (up.y > WALKABLE) {
					return [hit.point.x, hit.point.y, hit.point.z];
				}
			}
			return null;
		},
		get light(): MapLight | null {
			if (!shown) {
				return null;
			}
			const direction = new THREE.Vector3(
				...shown.info.sun.direction
			).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
			return {
				ambient: shown.info.ambient,
				sun: {
					color: shown.info.sun.color,
					direction: [direction.x, direction.y, direction.z],
				},
			};
		},
		show,
		get sky() {
			return shown?.sky ? { texture: shown.sky, yaw } : null;
		},
	};
}
