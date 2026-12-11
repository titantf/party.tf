// Reads the files the TF2 asset pipeline (tools/tf-assets) writes into the
// assets folder: items-<class>.json (weapons and cosmetics per class),
// trade-goods.json (keys, metal, crates and tools, from trade_goods.py) and
// effects.json (unusual effects). Each file is checked against its shape.

import { join } from "node:path";

import {
	TF2_CLASSES,
	type Tf2Class,
} from "@party.tf/api-client/trading/item-spec";
import {
	CATALOG_SLOTS,
	type CatalogItem,
	TRADE_GOOD_KINDS,
} from "@party.tf/api-client/trading/items";
import { z } from "zod";

/** Where the web app serves the catalog icons (apps/web/public/assets/tf). */
export const CATALOG_ICON_BASE = "/assets/tf/icons";

const classFileSchema = z.object({
	items: z.record(
		z.string(),
		z.object({ i: z.string(), n: z.string(), s: z.enum(CATALOG_SLOTS) })
	),
});

const tradeGoodsFileSchema = z.object({
	items: z.record(
		z.string(),
		z.object({
			icon: z.string().nullable(),
			kind: z.enum(TRADE_GOOD_KINDS),
			name: z.string().min(1),
			tradable: z.boolean(),
		})
	),
});

const effectsFileSchema = z.record(z.string(), z.string());

async function readFile<T>(
	dir: string,
	name: string,
	schema: z.ZodType<T>
): Promise<T> {
	const path = join(dir, name);
	const file = Bun.file(path);
	if (!(await file.exists())) {
		throw new Error(`Trading catalog file is missing: ${path}`);
	}
	return schema.parse(await file.json());
}

function iconUrl(icon: string | null): string {
	return icon ? `${CATALOG_ICON_BASE}/${icon}.webp` : "";
}

/**
 * Weapons and cosmetics, one entry per defindex with every class whose file
 * lists the item.
 */
export async function readEquipment(
	dir: string
): Promise<Map<number, CatalogItem>> {
	const classFiles = await Promise.all(
		TF2_CLASSES.map(
			async (tf2Class) =>
				[
					tf2Class,
					await readFile(dir, `items-${tf2Class}.json`, classFileSchema),
				] as const
		)
	);
	const items = new Map<number, CatalogItem>();
	for (const [tf2Class, file] of classFiles) {
		for (const [key, entry] of Object.entries(file.items)) {
			addClass(items, Number(key), tf2Class, entry);
		}
	}
	return items;
}

function addClass(
	items: Map<number, CatalogItem>,
	defindex: number,
	tf2Class: Tf2Class,
	entry: z.infer<typeof classFileSchema>["items"][string]
): void {
	const known = items.get(defindex);
	if (known) {
		known.classes.push(tf2Class);
		return;
	}
	items.set(defindex, {
		classes: [tf2Class],
		defindex,
		iconUrl: iconUrl(entry.i),
		kind: entry.s === "cosmetic" ? "cosmetic" : "weapon",
		name: entry.n,
		slot: entry.s,
	});
}

/** The tradable trade goods; untradable ones can never be listed or asked for. */
export async function readTradeGoods(dir: string): Promise<CatalogItem[]> {
	const file = await readFile(dir, "trade-goods.json", tradeGoodsFileSchema);
	return Object.entries(file.items)
		.filter(([, good]) => good.tradable)
		.map(([key, good]) => ({
			classes: [],
			defindex: Number(key),
			iconUrl: iconUrl(good.icon),
			kind: good.kind,
			name: good.name,
			slot: null,
		}));
}

/** Unusual effect names by id, without the game's "Invalid Particle" (id 0). */
export async function readEffects(dir: string): Promise<Map<number, string>> {
	const effects = await readFile(dir, "effects.json", effectsFileSchema);
	return new Map(
		Object.entries(effects)
			.map(([key, name]) => [Number(key), name] as const)
			.filter(([id]) => id > 0)
	);
}
