// Saved HUDs (tool 3). The layout is the HUD builder's own document (packages/hud
// owns its schema); here it is stored versioned by schemaVersion, so a later
// builder can migrate old saves, and bounded in size.

import { z } from "zod";

import {
	boundedJsonDocument,
	type JsonBounds,
	looseJsonObject,
} from "./bounded-json";
import { shortLabelSchema } from "./common";
import { type CreationTypes, defineCreationContract } from "./creation";

export const HUD_LAYOUT_MAX_BYTES = 128 * 1024;

export const HUD_LAYOUT_BOUNDS: JsonBounds = {
	maxArrayLength: 2000,
	maxBytes: HUD_LAYOUT_MAX_BYTES,
	maxDepth: 12,
	maxKeyLength: 128,
};

/**
 * The inner schema of a saved layout: the one place the HUD builder's
 * document schema plugs in. packages/hud has not published one yet, so any
 * JSON object within HUD_LAYOUT_BOUNDS is accepted.
 */
export function hudLayoutSchema() {
	return looseJsonObject();
}

/** An aspect ratio such as "16:9". */
export const aspectRatioSchema = z
	.string()
	.regex(/^\d{1,2}:\d{1,2}$/, "Not an aspect ratio");

export const hudContract = defineCreationContract({
	body: {
		layout: boundedJsonDocument(HUD_LAYOUT_BOUNDS, hudLayoutSchema()),
	},
	filters: { tag: shortLabelSchema.optional() },
	kind: "hud",
	limits: { maxPerOwner: 100, maxRequestBytes: HUD_LAYOUT_MAX_BYTES + 4096 },
	path: "huds",
	preview: {
		ratios: z
			.array(aspectRatioSchema)
			.min(1)
			.max(6)
			.refine((ratios) => new Set(ratios).size === ratios.length, {
				message: "Each ratio once",
			}),
		schemaVersion: z.literal(1),
		tags: z
			.array(shortLabelSchema)
			.max(5)
			.refine((tags) => new Set(tags).size === tags.length, {
				message: "Each tag once",
			}),
	},
});

export type Hud = CreationTypes<typeof hudContract>;
