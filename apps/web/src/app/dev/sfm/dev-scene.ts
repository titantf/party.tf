// The dev page's opening scene: a Heavy and a Soldier in their hats on a
// 2Fort noon, a beat apart, while the camera pushes in from a wide to a
// three-quarter and on to the Heavy's face, a rocket launcher lying in front
// of them. They open on the class model's own proud pose; once their clip
// lists are in, each breaks into the favourite taunt (startingClip).

import {
	type ClipInfo,
	SCENE_SCHEMA_VERSION,
	type SceneInput,
} from "@party.tf/stage";

/** The mercs the scene opens with, whose clip the page picks once known. */
export const DEV_MERCS = [
	{ cls: "heavy", id: "heavy" },
	{ cls: "soldier", id: "soldier" },
] as const;

/** The taunt the scene shows off, once the clips are extracted. */
const FAVOURITE = "kazotsky_kick";

/** The clip every class model has of its own. */
const OPENING_CLIP = "proud";

/** The clip a merc starts on: the favourite taunt, any taunt, or the
 * class model's own proud pose while no clips are extracted. */
export function startingClip(clips: readonly ClipInfo[]): string {
	return (
		clips.find((clip) => clip.name === FAVOURITE)?.name ??
		clips.find((clip) => clip.category === "taunt")?.name ??
		clips.find((clip) => clip.name === OPENING_CLIP)?.name ??
		clips[0]?.name ??
		"idle"
	);
}

/** The camera pushing in over a scene: a wide, a three-quarter past the
 * middle, and a close-up at the end on `subject` (the whole cast when left
 * out). */
export function pushInPath(
	duration: number,
	subject?: string
): SceneInput["camera"]["path"] {
	return [
		{ preset: "wide", t: 0 },
		{ preset: "three-quarter", t: Math.round(duration * 56) / 100 },
		{ preset: "close-up", subject, t: duration },
	];
}

const DURATION = 8;

export const DEV_SCENE: SceneInput = {
	camera: { path: pushInPath(DURATION, "heavy") },
	duration: DURATION,
	lighting: "noon",
	look: "team",
	mercs: [
		{
			clip: OPENING_CLIP,
			cls: "heavy",
			facing: 0.35,
			id: "heavy",
			loadout: [{ defindex: 97, slot: "cosmetic" }],
			position: [-0.75, 0, 0],
			start: 0.4,
		},
		{
			clip: OPENING_CLIP,
			cls: "soldier",
			facing: -0.35,
			id: "soldier",
			loadout: [{ defindex: 378, paint: 0xb8_38_3b, slot: "cosmetic" }],
			position: [0.75, 0, 0],
			start: 0.9,
		},
	],
	props: [
		{
			id: "launcher",
			model: "weapons/c_models/c_rocketlauncher/c_rocketlauncher",
			position: [0.1, 0, 1.1],
			rotation: [0, 0.9, Math.PI / 2],
		},
	],
	schemaVersion: SCENE_SCHEMA_VERSION,
	title: "Two mercs, one taunt",
};
