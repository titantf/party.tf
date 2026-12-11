// How the stage draws: TF2's own shading ("team", as in Meet the Team), or
// an anime cel look ("cel"): flat tones in three steps, an ink line round
// every merc and item, and a soft rim of light on the edges. Both keep
// TF2's paint and tints, so an item looks like itself in either.

import type * as Three from "three";

import type { StageKit } from "./kit";
import { paintOf, paintShader } from "./materials";
import { eachMesh } from "./tree";

export const LOOK_IDS = ["team", "cel"] as const;

export type LookId = (typeof LOOK_IDS)[number];

export const LOOKS: Readonly<Record<LookId, { name: string; note: string }>> = {
	cel: { name: "Anime cel", note: "Flat tones, ink lines, soft rim light" },
	team: { name: "Meet the Team", note: "TF2's own shading" },
};

export function isLookId(value: string): value is LookId {
	return (LOOK_IDS as readonly string[]).includes(value);
}

/**
 * The cel look's tones by how squarely a lamp meets the surface, out of
 * 255: the back half of the gradient (a lamp behind the surface) gives no
 * light, the front half three flat steps. A toon gradient that lit the back
 * half too added every rim and fill lamp to every face and washed the mercs
 * out to white.
 */
const TONES = [0, 0, 0, 72, 150, 230];
/** Ink: a warm near-black, as thick as TF2's own cel-ish linework reads. */
const INK = { color: [0.09, 0.06, 0.05], thickness: 0.0045 } as const;
const RIM_COLOR = 0xff_f2_e0;
const RIM_STRENGTH = 0.38;

/** The rim light, laid on after the toon light: brighter where the surface
 * turns away from the camera. */
const RIM_FRAGMENT = `float celRim = 1.0 - max( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0 );
	outgoingLight += celRimColor * smoothstep( 0.6, 0.92, celRim ) * celRimStrength;
	#include <opaque_fragment>`;

/** Outline settings OutlineEffect reads off each material. */
interface OutlineParameters {
	alpha?: number;
	color?: readonly number[];
	thickness?: number;
	visible: boolean;
}

/** Keeps a mesh out of the ink pass (a floor shadow, a sprite). */
export function noInk(material: Three.Material): void {
	material.userData.outlineParameters = {
		visible: false,
	} satisfies OutlineParameters;
}

export interface LookRenderer {
	dispose: () => void;
	/** Draws the root in the look now, and again whenever it changes. */
	dress: (root: Three.Object3D) => void;
	/** The look now. */
	readonly id: LookId;
	/** Draws a frame in the look. */
	render: (scene: Three.Scene, camera: Three.Camera) => void;
	set: (look: LookId) => void;
	/** Gives the root back its own materials and stops following it. */
	undress: (root: Three.Object3D) => void;
}

export function createLookRenderer(
	kit: StageKit,
	renderer: Three.WebGLRenderer,
	look: LookId = "team"
): LookRenderer {
	const { OutlineEffect, THREE } = kit;
	const ink = new OutlineEffect(renderer, {
		defaultAlpha: 1,
		defaultColor: [...INK.color],
		defaultKeepAlive: true,
		defaultThickness: INK.thickness,
	});
	// three's OutlineEffect (r181) never sets its own autoClear, so its main
	// pass ran with the renderer's autoClear undefined: nothing was cleared,
	// and on a stage that keeps its drawing buffer (the SFM stage) the last
	// frame's depth hid the class bodies. Clear like a plain render does.
	ink.autoClear = true;
	const gradient = new THREE.DataTexture(
		new Uint8Array(TONES),
		TONES.length,
		1,
		THREE.RedFormat
	);
	gradient.minFilter = THREE.NearestFilter;
	gradient.magFilter = THREE.NearestFilter;
	gradient.needsUpdate = true;
	const rimColor = new THREE.Color(RIM_COLOR);

	/** Each material's cel twin, made once. */
	const twins = new Map<Three.Material, Three.Material>();
	/** Every mesh dressed, with its own materials. */
	const own = new Map<Three.Mesh, Three.Material | Three.Material[]>();
	const roots = new Set<Three.Object3D>();
	let current = look;

	function celTwin(material: Three.Material): Three.Material {
		const found = twins.get(material);
		if (found) {
			return found;
		}
		const source = material as Three.MeshStandardMaterial;
		if (!source.isMeshStandardMaterial) {
			twins.set(material, material);
			return material;
		}
		const twin = new THREE.MeshToonMaterial({
			alphaTest: source.alphaTest,
			color: source.color.clone(),
			depthWrite: source.depthWrite,
			gradientMap: gradient,
			map: source.map,
			opacity: source.opacity,
			side: source.side,
			transparent: source.transparent,
		});
		const paint = paintOf(source);
		twin.onBeforeCompile = (shader) => {
			if (paint) {
				paintShader(shader, paint);
			}
			shader.uniforms.celRimColor = { value: rimColor };
			shader.uniforms.celRimStrength = { value: RIM_STRENGTH };
			shader.fragmentShader = `uniform vec3 celRimColor;\nuniform float celRimStrength;\n${shader.fragmentShader.replace(
				"#include <opaque_fragment>",
				RIM_FRAGMENT
			)}`;
		};
		twin.customProgramCacheKey = () =>
			`cel-${paint ? paint.getHexString() : "plain"}`;
		twins.set(material, twin);
		return twin;
	}

	function apply(root: Three.Object3D) {
		eachMesh(root, (mesh) => {
			if (!own.has(mesh)) {
				own.set(mesh, mesh.material);
			}
			const mine = own.get(mesh) as Three.Material | Three.Material[];
			if (current === "team") {
				mesh.material = mine;
			} else {
				mesh.material = Array.isArray(mine) ? mine.map(celTwin) : celTwin(mine);
			}
		});
	}

	function restore(root: Three.Object3D) {
		eachMesh(root, (mesh) => {
			const mine = own.get(mesh);
			if (mine) {
				mesh.material = mine;
				own.delete(mesh);
			}
		});
	}

	return {
		dispose() {
			for (const root of roots) {
				restore(root);
			}
			roots.clear();
			for (const [material, twin] of twins) {
				if (twin !== material) {
					twin.dispose();
				}
			}
			twins.clear();
			gradient.dispose();
		},
		dress(root) {
			roots.add(root);
			apply(root);
		},
		get id() {
			return current;
		},
		render(scene, camera) {
			if (current === "cel") {
				ink.render(scene, camera);
			} else {
				renderer.render(scene, camera);
			}
		},
		set(next) {
			current = next;
			for (const root of roots) {
				apply(root);
			}
		},
		undress(root) {
			roots.delete(root);
			restore(root);
		},
	};
}
