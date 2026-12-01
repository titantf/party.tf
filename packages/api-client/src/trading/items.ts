// Items as the API returns them: a spec plus what a screen needs to draw it.

import { z } from "zod";

import {
	defindexSchema,
	itemSpecSchema,
	qualitySchema,
	tf2ClassSchema,
} from "./item-spec";
import { searchParamsSchema } from "./query";
import { steamId64Schema } from "./steam";

/** A spec with its display name, icon and the classes that can use it. */
export const describedItemSchema = z.object({
	/** Empty for items no class equips (tools, paint, currency). */
	classes: z.array(tf2ClassSchema),
	iconUrl: z.string(),
	name: z.string(),
	spec: itemSpecSchema,
});
export type DescribedItem = z.infer<typeof describedItemSchema>;

export const assetIdSchema = z.string().regex(/^\d{1,20}$/, "Not an asset id");

/** An item in a Steam backpack, as imported from the user's inventory. */
export const ownedItemSchema = describedItemSchema.extend({
	assetId: assetIdSchema,
	tradable: z.boolean(),
});
export type OwnedItem = z.infer<typeof ownedItemSchema>;

export const inventorySchema = z.object({
	fetchedAt: z.iso.datetime(),
	items: z.array(ownedItemSchema),
	/**
	 * True when Steam could not be asked just now (rate limit, outage) and this
	 * is the last import, older than the cache period.
	 */
	stale: z.boolean(),
	steamId: steamId64Schema,
	/** Assets in the backpack, including any the import could not map. */
	totalAssets: z.number().int(),
});
export type Inventory = z.infer<typeof inventorySchema>;

/** refresh=true asks Steam again unless the last import is under a minute old. */
export const inventoryQuerySchema = searchParamsSchema({
	refresh: z.boolean().optional(),
});
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

export const CATALOG_SLOTS = [
	"primary",
	"secondary",
	"melee",
	"pda",
	"pda2",
	"building",
	"cosmetic",
] as const;

/**
 * Trade goods, from the game's item schema: keys, metal (Scrap, Reclaimed,
 * Refined), crates and cases, and tools (Name Tags, paint, Strange Parts,
 * Killstreak Kits, Tour of Duty Tickets and the rest).
 */
export const TRADE_GOOD_KINDS = ["key", "metal", "crate", "tool"] as const;
export type TradeGoodKind = (typeof TRADE_GOOD_KINDS)[number];

/** What a catalog item is: a weapon or cosmetic a class equips, or a trade good. */
export const CATALOG_KINDS = [
	"weapon",
	"cosmetic",
	...TRADE_GOOD_KINDS,
] as const;
export const catalogKindSchema = z.enum(CATALOG_KINDS);
export type CatalogKind = z.infer<typeof catalogKindSchema>;

export const catalogItemSchema = z.object({
	/** Empty for trade goods, which no class equips. */
	classes: z.array(tf2ClassSchema),
	defindex: defindexSchema,
	iconUrl: z.string(),
	kind: catalogKindSchema,
	name: z.string(),
	/** The loadout slot of a weapon or cosmetic; null for trade goods. */
	slot: z.enum(CATALOG_SLOTS).nullable(),
});
export type CatalogItem = z.infer<typeof catalogItemSchema>;

export const MAX_CATALOG_RESULTS = 50;

export const catalogSearchSchema = searchParamsSchema({
	class: tf2ClassSchema.optional(),
	kind: catalogKindSchema.optional(),
	limit: z.number().int().min(1).max(MAX_CATALOG_RESULTS).optional(),
	q: z.string().trim().min(1).max(60).optional(),
	slot: z.enum(CATALOG_SLOTS).optional(),
});
export type CatalogSearch = z.infer<typeof catalogSearchSchema>;

/** Everything a filter bar needs to offer: qualities, effects, paints. */
export const catalogAttributesSchema = z.object({
	effects: z.array(z.object({ id: z.number().int(), name: z.string() })),
	killstreakTiers: z.array(
		z.object({ name: z.string(), tier: z.number().int() })
	),
	paints: z.array(
		z.object({
			blu: z.number().int().optional(),
			id: z.number().int(),
			name: z.string(),
		})
	),
	qualities: z.array(z.object({ id: z.number().int(), name: qualitySchema })),
});
export type CatalogAttributes = z.infer<typeof catalogAttributesSchema>;
