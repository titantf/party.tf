// Loadouts (tool 1): one class, the items it wears, and how the stage shows it.
// Structural rules live here so the builder can check them before sending;
// the server adds the item catalog checks on top.

import { z } from "zod";

import { tfClassSchema } from "./common";
import { type CreationTypes, defineCreationContract } from "./creation";

/** Item slots as the item catalog names them. A class wears up to three cosmetics. */
export const LOADOUT_SLOTS = [
	"primary",
	"secondary",
	"melee",
	"pda",
	"pda2",
	"building",
	"cosmetic",
] as const;
export const loadoutSlotSchema = z.enum(LOADOUT_SLOTS);
export type LoadoutSlot = z.infer<typeof loadoutSlotSchema>;

/** Slots that can hold an Australium or Festive weapon. */
export const WEAPON_SLOTS: readonly LoadoutSlot[] = [
	"primary",
	"secondary",
	"melee",
];
export const MAX_COSMETICS = 3;
export const MAX_LOADOUT_ITEMS = LOADOUT_SLOTS.length - 1 + MAX_COSMETICS;

export const LIGHT_PRESETS = ["studio", "noon", "dusk", "spot"] as const;
export const lightPresetSchema = z.enum(LIGHT_PRESETS);

export const TEAMS = ["red", "blu"] as const;
export const teamSchema = z.enum(TEAMS);

const MAX_DEFINDEX = 1_000_000;
const MAX_PAINT = 0xff_ff_ff;
const MAX_EFFECT_ID = 100_000;
const MAX_STYLE = 64;
const STAGE_EXTENT = 10_000;

export const loadoutItemSchema = z
	.object({
		australium: z.boolean().optional(),
		defindex: z.number().int().min(0).max(MAX_DEFINDEX),
		festive: z.boolean().optional(),
		/** Paint as a 24 bit RGB colour, the way TF2 stores it. */
		paint: z.number().int().min(0).max(MAX_PAINT).optional(),
		slot: loadoutSlotSchema,
		style: z.number().int().min(0).max(MAX_STYLE).optional(),
		/** Unusual effect id from the effects list. */
		unusual: z.number().int().min(1).max(MAX_EFFECT_ID).optional(),
	})
	.strict();
export type LoadoutItem = z.infer<typeof loadoutItemSchema>;

const coordinate = z.number().min(-STAGE_EXTENT).max(STAGE_EXTENT);
const vector3 = z.tuple([coordinate, coordinate, coordinate]);

export const cameraSchema = z
	.object({
		fov: z.number().min(10).max(120),
		position: vector3,
		target: vector3,
	})
	.strict();

/** A stance name from the class stance list, such as "item1". */
export const poseSchema = z
	.string()
	.regex(/^[A-Za-z0-9_]{1,48}$/, "Not a stance name");

/** Slot and attribute rules that need no catalog. */
export function findLoadoutItemProblems(
	items: readonly LoadoutItem[]
): { index: number; message: string }[] {
	const problems: { index: number; message: string }[] = [];
	const seenDefindex = new Set<number>();
	const seenSlots = new Set<LoadoutSlot>();
	let cosmetics = 0;
	for (const [index, item] of items.entries()) {
		if (seenDefindex.has(item.defindex)) {
			problems.push({ index, message: "This item is already worn" });
		}
		seenDefindex.add(item.defindex);
		if (item.slot === "cosmetic") {
			cosmetics += 1;
			if (cosmetics > MAX_COSMETICS) {
				problems.push({
					index,
					message: `At most ${MAX_COSMETICS} cosmetics`,
				});
			}
		} else if (seenSlots.has(item.slot)) {
			problems.push({ index, message: `The ${item.slot} slot is taken` });
		}
		seenSlots.add(item.slot);
		const isWeapon = WEAPON_SLOTS.includes(item.slot);
		if (!isWeapon && (item.australium || item.festive)) {
			problems.push({
				index,
				message: "Only weapons can be Australium or Festive",
			});
		}
	}
	return problems;
}

export const loadoutItemsSchema = z
	.array(loadoutItemSchema)
	.max(MAX_LOADOUT_ITEMS)
	.superRefine((items, ctx) => {
		for (const problem of findLoadoutItemProblems(items)) {
			ctx.addIssue({
				code: "custom",
				message: problem.message,
				path: [problem.index],
			});
		}
	});

export const loadoutContract = defineCreationContract({
	body: {},
	filters: { class: tfClassSchema.optional() },
	kind: "loadout",
	limits: { maxPerOwner: 500, maxRequestBytes: 16 * 1024 },
	path: "loadouts",
	preview: {
		camera: cameraSchema,
		class: tfClassSchema,
		items: loadoutItemsSchema,
		light: lightPresetSchema,
		pose: poseSchema,
		schemaVersion: z.literal(1),
		team: teamSchema,
	},
});

export type Loadout = CreationTypes<typeof loadoutContract>;
