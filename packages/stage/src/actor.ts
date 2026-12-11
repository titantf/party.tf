// One merc of a scene: built in his loadout and team skin like on the
// loadout stage, stood at his mark, playing his clip on the scene's clock,
// with his shadow and his unusual effect. He can be moved and turned without
// being built again. The scene stage (sfm-stage.ts) moves the clock;
// an actor only answers where he is at a second.

import type * as Three from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

import { fetchCatalog, outfitFor } from "./catalog";
import type { ClipLibrary, LoadedClip } from "./clips";
import type { StageItem } from "./dress";
import type { StageKit } from "./kit";
import { noInk } from "./look";
import { type BuiltMerc, buildMerc } from "./merc-build";
import { createPoser } from "./poser";
import { blobShadow } from "./room";
import type { SceneMerc } from "./scene-schema";
import { fetchStances, type Stances } from "./stance";
import type { TeamSkins } from "./team-skins";
import { type ClipTiming, clipAt } from "./timeline";
import { unusualId } from "./unusual-ids";
import { type UnusualHalo, unusualHalo } from "./unusual-sprite";

export interface Actor {
	built: BuiltMerc;
	/** The clip he plays, or null when his class has none of that name (he
	 * then stands in his pose). */
	clip: LoadedClip | null;
	dispose: () => void;
	/** His mark, turned to face his way; the merc is inside. */
	group: Three.Group;
	/** The merc as the scene has him now, his latest mark included. */
	readonly merc: SceneMerc;
	/** Stands him on another mark, facing another way, at once. */
	place: (position: SceneMerc["position"], facing: number) => void;
	/** Poses him for scene second `now`, facing `camera` for his effect. */
	update: (now: number, camera: Three.Camera) => void;
}

export interface ActorInput {
	base: string;
	classModel: (cls: string) => Promise<GLTF>;
	clips: ClipLibrary;
	kit: StageKit;
	load: (url: string) => Promise<GLTF>;
	merc: SceneMerc;
	/** Where his effect sprites go. */
	scene: Three.Scene;
	shadowTexture: Three.Texture;
	skins: TeamSkins;
}

/** What he wears and which weapon he holds, from his loadout. A class
 * without its item catalog stands in stock. */
async function outfit(
	base: string,
	merc: SceneMerc
): Promise<{ held: string; items: StageItem[] }> {
	const fallback = merc.held ?? "primary";
	try {
		const catalog = await fetchCatalog(base, merc.cls);
		const worn = outfitFor(catalog, merc.loadout, merc.held);
		return { held: worn.held ?? fallback, items: worn.items };
	} catch {
		return { held: fallback, items: [] };
	}
}

/** Where a merc stands on his group: his mark and facing, moved at once.
 * `merc` is the merc as he stands now. */
export function createMark(
	group: Three.Object3D,
	start: SceneMerc
): Pick<Actor, "merc" | "place"> {
	let merc = start;
	const mark: Pick<Actor, "merc" | "place"> = {
		get merc() {
			return merc;
		},
		place(position, facing) {
			merc = { ...merc, facing, position };
			group.position.set(...position);
			group.rotation.y = facing;
		},
	};
	mark.place(start.position, start.facing);
	return mark;
}

export async function createActor(input: ActorInput): Promise<Actor> {
	const { kit, merc } = input;
	const { THREE } = kit;
	const [gltf, stances, worn, loaded, skin] = await Promise.all([
		input.classModel(merc.cls),
		fetchStances(input.base, merc.cls).catch((): Stances | null => null),
		outfit(input.base, merc),
		input.clips.clip(merc.cls, merc.clip),
		input.skins.skin(merc.team),
	]);
	const built = await buildMerc({
		base: input.base,
		gltf,
		items: worn.items,
		kit,
		load: input.load,
		pose: worn.held,
		reducedMotion: false,
		skin,
		stances,
	});
	const group = new THREE.Group();
	group.name = merc.id;
	group.add(built.root);
	const mark = createMark(group, merc);

	const shadow = blobShadow(THREE, input.shadowTexture);
	noInk(shadow.mesh.material);
	shadow.mesh.scale.set(built.foot * 1.1, built.foot * 0.7, 1);
	shadow.mesh.position.y = 0.002;
	group.add(shadow.mesh);

	const effectId = unusualId(
		merc.loadout.find((item) => item.unusual)?.unusual
	);
	const halo: UnusualHalo | null =
		effectId && built.head
			? unusualHalo(THREE, effectId, built.head, built.height, input.scene)
			: null;

	const poser = createPoser(THREE, built.root);
	const timing: ClipTiming = {
		blend: merc.blend,
		freezeAt: merc.freezeAt,
		loop: merc.loop ?? loaded?.info.loop ?? true,
		speed: merc.speed,
		start: merc.start,
	};

	return {
		built,
		clip: loaded,
		dispose() {
			poser.dispose();
			halo?.dispose();
			shadow.dispose();
			group.removeFromParent();
			built.release();
		},
		group,
		get merc() {
			return mark.merc;
		},
		place: mark.place,
		update(now, camera) {
			const clip = loaded?.clip;
			const at = clip ? clipAt(timing, clip.duration, now) : null;
			if (!at || at.weight < 1) {
				// Breathing in his stand pose, under a clip still fading in.
				built.animate(0, now);
			}
			poser.pose(clip && at ? [{ clip, ...at }] : []);
			halo?.update(now, camera);
		},
	};
}
