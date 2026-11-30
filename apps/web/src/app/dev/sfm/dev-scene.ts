// The dev page's scene: a Heavy and a Soldier in their hats on a 2Fort noon,
// both breaking into a taunt a beat apart while the camera pushes in from a
// wide to a three-quarter and on to the Heavy's face, a rocket launcher
// lying in front of them.

import {
	type ClipInfo,
	type LightId,
	type LookId,
	SCENE_SCHEMA_VERSION,
	type SceneInput,
} from "@party.tf/stage";

export const DEV_MERCS = [
	{ cls: "heavy", id: "heavy" },
	{ cls: "soldier", id: "soldier" },
] as const;

export type DevMercId = (typeof DEV_MERCS)[number]["id"];

/** The taunt the scene shows off, once the clips are extracted. */
const FAVOURITE = "kazotsky_kick";

/** The clip a merc starts on: the favourite taunt, any taunt, or the
 * class model's own proud pose while no clips are extracted. */
export function startingClip(clips: readonly ClipInfo[]): string {
	return (
		clips.find((clip) => clip.name === FAVOURITE)?.name ??
		clips.find((clip) => clip.category === "taunt")?.name ??
		clips.find((clip) => clip.name === "proud")?.name ??
		clips[0]?.name ??
		"idle"
	);
}

export function devScene(
	clips: Readonly<Record<DevMercId, string>>,
	light: LightId,
	look: LookId
): SceneInput {
	return {
		camera: {
			path: [
				{ preset: "wide", t: 0 },
				{ preset: "three-quarter", t: 4.5 },
				{ preset: "close-up", subject: "heavy", t: 8 },
			],
		},
		duration: 8,
		lighting: light,
		look,
		mercs: [
			{
				clip: clips.heavy,
				cls: "heavy",
				facing: 0.35,
				id: "heavy",
				loadout: [{ defindex: 97, slot: "cosmetic" }],
				position: [-0.75, 0, 0],
				start: 0.4,
			},
			{
				clip: clips.soldier,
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
}
