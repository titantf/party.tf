// The call sheet of Easy SFM as data: the sets, the shots, and the step from
// four choices to the scene document the stage plays (@party.tf/stage).
// No React here.

import {
	type CameraPreset,
	type ClassCatalog,
	type ClipInfo,
	catalogItem,
	type LightId,
	type LoadoutItem,
	type LookId,
	loadoutItemSchema,
	SCENE_SCHEMA_VERSION,
	type SceneBackground,
	type SceneInput,
	type TfClass,
	UNUSUAL_BY_TF_ID,
	type UnusualEffectId,
} from "@party.tf/stage";

import { type Kit, kitPicks, type WeaponSlot } from "./loadout-kit";

/** A set: a backdrop and the light that goes with it. */
export interface StageSet {
	background: Extract<SceneBackground, { kind: "gradient" }>;
	id: string;
	light: LightId;
	name: string;
}

function backdrop(top: string, bottom: string): StageSet["background"] {
	return { bottom, kind: "gradient", top };
}

export const SETS: readonly StageSet[] = [
	{
		background: backdrop("#5a4636", "#17120f"),
		id: "studio",
		light: "studio",
		name: "Studio",
	},
	{
		background: backdrop("#c2564a", "#4f1b19"),
		id: "red",
		light: "studio",
		name: "RED base",
	},
	{
		background: backdrop("#7aa5c0", "#22394a"),
		id: "blu",
		light: "studio",
		name: "BLU base",
	},
	{
		background: backdrop("#8fc0df", "#e2c79b"),
		id: "noon",
		light: "noon",
		name: "2Fort noon",
	},
	{
		background: backdrop("#f29a55", "#3d2540"),
		id: "dusk",
		light: "dusk",
		name: "Dusk",
	},
	{
		background: backdrop("#241b17", "#050403"),
		id: "spot",
		light: "spot",
		name: "Spotlight",
	},
];

/** Where the camera stands, in the order the reel offers them. */
export const SHOTS: readonly { id: CameraPreset; name: string }[] = [
	{ id: "three-quarter", name: "Three-quarter" },
	{ id: "close-up", name: "Close-up" },
	{ id: "wide", name: "Wide" },
	{ id: "low-hero", name: "Low hero" },
	{ id: "front", name: "Front" },
	{ id: "side", name: "Side" },
	{ id: "high", name: "From above" },
];

export const MAX_REEL = 5;

export function shotName(id: CameraPreset): string {
	return SHOTS.find((shot) => shot.id === id)?.name ?? id;
}

/** The next shot a reel does not have yet, or the first one. */
export function nextShot(reel: readonly CameraPreset[]): CameraPreset {
	return (SHOTS.find((shot) => !reel.includes(shot.id)) ?? SHOTS[0]).id;
}

const LOOP_SECONDS = 5;
const MIN_SECONDS = 2;
const MAX_SECONDS = 15;
const SECONDS_PER_SHOT = 2;

/**
 * How long the film runs: a looping clip or a pose gets five seconds, a
 * taunt its own length, and never less than two seconds a shot.
 */
export function filmSeconds(clip: ClipInfo | undefined, shots: number): number {
	const own =
		clip && !clip.loop
			? Math.min(Math.max(clip.length, MIN_SECONDS), MAX_SECONDS)
			: LOOP_SECONDS;
	return Math.max(own, shots * SECONDS_PER_SHOT);
}

/** The second of the film a shot of the reel starts at. */
export function shotStart(
	index: number,
	shots: number,
	seconds: number
): number {
	return (index * seconds) / shots;
}

/** "4 s", or "Loop" for a clip that repeats. */
export function clipLength(clip: ClipInfo): string {
	return clip.loop ? "Loop" : `${Math.max(1, Math.round(clip.length))} s`;
}

/** TF2's particle id of an effect the stage draws. */
function tfEffectId(effect: UnusualEffectId | ""): number | undefined {
	const found = Object.entries(UNUSUAL_BY_TF_ID).find(
		([, id]) => id === effect
	);
	return found ? Number(found[0]) : undefined;
}

/** A kit as the scene stores it: each pick with its catalog slot. The
 * unusual effect goes on the first cosmetic, as TF2 keeps it on the hat. */
function sceneLoadout(
	catalog: ClassCatalog,
	kit: Kit,
	effect: UnusualEffectId | ""
): LoadoutItem[] {
	const items: LoadoutItem[] = [];
	let unusual = tfEffectId(effect);
	for (const pick of kitPicks(kit)) {
		const slot = catalogItem(catalog, pick.defindex)?.s;
		const item = loadoutItemSchema.safeParse({
			...pick,
			slot,
			...(slot === "cosmetic" && unusual ? { unusual } : {}),
		});
		if (item.success) {
			items.push(item.data);
			unusual = item.data.unusual ? undefined : unusual;
		}
	}
	return items;
}

export interface CallSheet {
	/** The clip the merc plays; the class model's idle while none is known. */
	clip: ClipInfo | undefined;
	cls: TfClass;
	effect: UnusualEffectId | "";
	held: WeaponSlot;
	kit: Kit;
	look: LookId;
	reel: readonly CameraPreset[];
	set: StageSet;
}

/** The scene a call sheet makes: one merc, centre stage, and the camera
 * gliding through the reel's shots. */
export function sheetScene(
	sheet: CallSheet,
	catalog: ClassCatalog
): SceneInput {
	const seconds = filmSeconds(sheet.clip, sheet.reel.length);
	return {
		background: sheet.set.background,
		camera: {
			path: sheet.reel.map((preset, index) => ({
				preset,
				t: shotStart(index, sheet.reel.length, seconds),
			})),
		},
		duration: seconds,
		lighting: sheet.set.light,
		look: sheet.look,
		mercs: [
			{
				clip: sheet.clip?.name ?? "idle",
				cls: sheet.cls,
				held: sheet.held,
				id: "lead",
				loadout: sceneLoadout(catalog, sheet.kit, sheet.effect),
			},
		],
		schemaVersion: SCENE_SCHEMA_VERSION,
		title: `${sheet.set.name}, ${sheet.clip?.title ?? "Idle"}`,
	};
}
