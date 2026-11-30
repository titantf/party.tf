// A scene's cast and set: every merc built and every prop placed, all at
// once, with a note of what did not go as written. A merc or prop that
// fails is left out and noted; the scene still plays with the rest.

import type * as Three from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

import { type Actor, createActor } from "./actor";
import type { Focus } from "./camera";
import type { ClipLibrary } from "./clips";
import type { StageKit } from "./kit";
import { type PlacedProp, placeProp } from "./props";
import type { SceneDoc } from "./scene-schema";

export interface Cast {
	actors: Actor[];
	/** Takes everyone off the stage and frees them. */
	dispose: () => void;
	/** Every merc and prop, for the look to dress. */
	groups: Three.Object3D[];
	problems: string[];
	props: PlacedProp[];
}

export interface CastInput {
	base: string;
	classModel: (cls: string) => Promise<GLTF>;
	clips: ClipLibrary;
	kit: StageKit;
	load: (url: string) => Promise<GLTF>;
	scene: Three.Scene;
	shadowTexture: Three.Texture;
}

/** How far apart the cast stands at least, for framing one merc. */
const MIN_CAST_WIDTH = 1.2;

/** The cast's middle, height and spread, for the camera's presets. */
export function castFocus(actors: readonly Actor[]): Focus {
	const xs = actors.map((actor) => actor.merc.position[0]);
	const zs = actors.map((actor) => actor.merc.position[2]);
	const spread = (values: number[]) =>
		Math.max(...values) - Math.min(...values);
	const mean = (values: number[]) =>
		values.reduce((sum, value) => sum + value, 0) / values.length;
	return {
		center: [mean(xs), 0, mean(zs)],
		height: Math.max(...actors.map((actor) => actor.built.height)),
		width: Math.max(MIN_CAST_WIDTH, Math.hypot(spread(xs), spread(zs)) + 1),
	};
}

/** Builds the scene's mercs and props; throws if not one merc could be. */
export async function buildCast(
	input: CastInput,
	doc: SceneDoc
): Promise<Cast> {
	const problems: string[] = [];
	const settled = await Promise.allSettled(
		doc.mercs.map((merc) => createActor({ ...input, merc }))
	);
	const actors: Actor[] = [];
	for (const [index, result] of settled.entries()) {
		if (result.status === "fulfilled") {
			actors.push(result.value);
		} else {
			problems.push(
				`${doc.mercs[index]?.id ?? index}: could not be built (${String(result.reason)})`
			);
		}
	}
	const placed = await Promise.all(
		doc.props.map((prop) =>
			placeProp(input.kit, input.load, input.base, prop).catch(() => {
				problems.push(`Prop ${prop.id}: ${prop.model} did not load`);
				return null;
			})
		)
	);
	const props = placed.filter((prop): prop is PlacedProp => prop !== null);
	const dispose = () => {
		for (const actor of actors) {
			actor.dispose();
		}
		for (const prop of props) {
			prop.dispose();
		}
	};
	if (actors.length === 0) {
		dispose();
		throw new Error(`No merc could be built: ${problems.join("; ")}`);
	}
	for (const actor of actors) {
		if (!actor.clip) {
			problems.push(
				`${actor.merc.id}: the ${actor.merc.cls} has no clip "${actor.merc.clip}", so he stands`
			);
		}
	}
	return {
		actors,
		dispose,
		groups: [
			...actors.map((actor) => actor.group),
			...props.map((prop) => prop.group),
		],
		problems,
		props,
	};
}
