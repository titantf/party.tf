// The one contract between the server and every client: what each class has
// equipped in TF2, read from the player's Steam backpack. The server builds
// it with fromPlayerItems and answers only this, no item ids or trade data;
// clients parse it with the same schema.

import { z } from "zod";

import { LOADOUT_POSITIONS, TF_CLASSES } from "./positions";
import { steamId64Schema } from "./steam-id";

/** Where the server mounts the equipped-items routes. */
export const EQUIPPED_API_PATH = "/api/tf/equipped";

/** Longest custom name kept, in characters. TF2's own limit is lower. */
export const CUSTOM_NAME_MAX = 100;

/** A colour as TF2 stores it: 0xRRGGBB. */
const colourSchema = z.number().int().min(0).max(0xff_ff_ff);

/** A paint's colour per team. Plain paints have the same colour for both. */
export const teamPaintSchema = z.object({
	blu: colourSchema,
	red: colourSchema,
});

export const wornItemSchema = z.object({
	/** Set when the item is an Australium weapon. */
	australium: z.literal(true).optional(),
	customName: z.string().min(1).max(CUSTOM_NAME_MAX).optional(),
	/** The item's definition index in TF2's item schema. */
	defindex: z.number().int().min(0),
	/** Unusual effect id (attribute 134). */
	effect: z.number().int().min(1).optional(),
	/** 1 Killstreak, 2 Specialized, 3 Professional (attribute 2025). */
	killstreak: z.number().int().min(1).max(3).optional(),
	paint: teamPaintSchema.optional(),
	/** TF2's quality number: 6 Unique, 11 Strange, 5 Unusual and so on. */
	quality: z.number().int().min(0),
	/** Killstreak sheen id (attribute 2014). */
	sheen: z.number().int().min(1).optional(),
	/** The style shown, for items with more than one. */
	style: z.number().int().min(0).optional(),
});

/** What one class wears, by loadout position. Empty positions are absent. */
export const classLoadoutSchema = z.partialRecord(
	z.enum(LOADOUT_POSITIONS),
	wornItemSchema
);

export const equippedSchema = z.object({
	/** Every class, each with what it wears. All empty for a private backpack. */
	classes: z.record(z.enum(TF_CLASSES), classLoadoutSchema),
	/** When the backpack was read from Steam. */
	fetchedAt: z.iso.datetime(),
	/** True when the backpack is private: Steam shows nothing equipped. */
	private: z.boolean(),
	steamId: steamId64Schema,
});

export type TeamPaint = z.infer<typeof teamPaintSchema>;
export type WornItem = z.infer<typeof wornItemSchema>;
export type ClassLoadout = z.infer<typeof classLoadoutSchema>;
export type Equipped = z.infer<typeof equippedSchema>;

export const EQUIPPED_ERROR_CODES = [
	/** A malformed Steam id, profile or query. */
	"invalid_request",
	/** /me without a signed-in user. */
	"unauthorized",
	/** /me for a user with no Steam account linked. */
	"forbidden",
	/** No Steam account by that id or profile name. */
	"unknown_profile",
	"rate_limited",
	/** Missing configuration: no Steam API key, Steam refusing it, or no API address on the site. */
	"not_configured",
	/** Steam could not be reached or answered with an error. */
	"steam_unavailable",
	/** Steam did not answer in time. */
	"steam_timeout",
	"internal",
] as const;

export type EquippedErrorCode = (typeof EQUIPPED_ERROR_CODES)[number];

/** Every error from the equipped-items routes has this body. */
export const equippedErrorSchema = z.object({
	error: z.object({
		code: z.enum(EQUIPPED_ERROR_CODES),
		message: z.string(),
	}),
});

export type EquippedError = z.infer<typeof equippedErrorSchema>;
