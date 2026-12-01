// Saved SFM scenes (tool 2). The scene is Easy SFM's own document (its schema
// belongs in packages/stage); here it is stored versioned by schemaVersion, so
// a later editor can migrate old saves, and bounded in size.

import { z } from "zod";

import {
	boundedJsonDocument,
	type JsonBounds,
	looseJsonObject,
} from "./bounded-json";
import { shortLabelSchema, tfClassSchema } from "./common";
import { type CreationTypes, defineCreationContract } from "./creation";

export const SCENE_MAX_BYTES = 512 * 1024;
export const SCENE_MAX_SECONDS = 120;

export const SCENE_BOUNDS: JsonBounds = {
	maxArrayLength: 10_000,
	maxBytes: SCENE_MAX_BYTES,
	maxDepth: 16,
	maxKeyLength: 128,
};

/**
 * The inner schema of a saved scene: the one place the Easy SFM scene schema
 * plugs in. packages/stage has not published one yet, so any JSON object
 * within SCENE_BOUNDS is accepted.
 */
export function sceneDocumentSchema() {
	return looseJsonObject();
}

export const sceneContract = defineCreationContract({
	body: {
		scene: boundedJsonDocument(SCENE_BOUNDS, sceneDocumentSchema()),
	},
	filters: { class: tfClassSchema.optional() },
	kind: "scene",
	limits: { maxPerOwner: 100, maxRequestBytes: SCENE_MAX_BYTES + 4096 },
	path: "scenes",
	preview: {
		/** The class the scene features, if it features one. */
		class: tfClassSchema.optional(),
		/** Clip length; absent for a still poster. */
		durationSeconds: z.number().positive().max(SCENE_MAX_SECONDS).optional(),
		/** The look preset, such as "Noir". */
		look: shortLabelSchema.optional(),
		schemaVersion: z.literal(1),
		/** The map set the scene is staged on, such as "2fort". */
		set: shortLabelSchema.optional(),
	},
});

export type Scene = CreationTypes<typeof sceneContract>;
