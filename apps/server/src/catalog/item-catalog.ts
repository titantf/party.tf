// The TF2 item catalog the asset pipeline writes (items-<class>.json and
// effects.json in the assets folder, outside git). Loaded once per class on
// first use and kept in memory; only the fields the loadout checks need are
// read.

import { join } from "node:path";
import type { TfClass } from "@party.tf/api-client/contracts/common";
import { loadoutSlotSchema } from "@party.tf/api-client/contracts/loadout";
import { file } from "bun";
import { z } from "zod";

export interface CatalogItem {
	slot: z.infer<typeof loadoutSlotSchema>;
	/** Style ids the item offers; empty when it has a single look. */
	styles: ReadonlySet<number>;
}

export interface ItemCatalog {
	hasEffect: (effectId: number) => Promise<boolean>;
	item: (
		tfClass: TfClass,
		defindex: number
	) => Promise<CatalogItem | undefined>;
}

const classFileSchema = z.object({
	items: z.record(
		z.string(),
		z.object({
			s: z.string(),
			st: z.record(z.string(), z.unknown()).optional(),
		})
	),
});

const effectsFileSchema = z.record(z.string(), z.string());

/** The effect id TF2 uses for "no particle"; it is not a real unusual effect. */
const INVALID_PARTICLE = 0;

async function readJsonFile(path: string): Promise<unknown> {
	const source = file(path);
	if (!(await source.exists())) {
		throw new Error(`Item catalog file missing: ${path}`);
	}
	return source.json();
}

function toCatalogItems(data: z.infer<typeof classFileSchema>) {
	const items = new Map<number, CatalogItem>();
	for (const [defindex, entry] of Object.entries(data.items)) {
		const slot = loadoutSlotSchema.safeParse(entry.s);
		// Items in slots a loadout has no place for (taunts, actions) are not wearable here.
		if (!slot.success) {
			continue;
		}
		items.set(Number(defindex), {
			slot: slot.data,
			styles: new Set(Object.keys(entry.st ?? {}).map(Number)),
		});
	}
	return items;
}

/** A catalog read from the assets folder (TF_ASSETS_DIR). */
export function createFileCatalog(assetsDir: string): ItemCatalog {
	const classes = new Map<TfClass, Promise<Map<number, CatalogItem>>>();
	let effects: Promise<ReadonlySet<number>> | undefined;

	const loadClass = (tfClass: TfClass) => {
		let loading = classes.get(tfClass);
		if (!loading) {
			loading = readJsonFile(join(assetsDir, `items-${tfClass}.json`)).then(
				(raw) => toCatalogItems(classFileSchema.parse(raw))
			);
			// A failed read is not cached, so a later request retries it.
			loading.catch(() => classes.delete(tfClass));
			classes.set(tfClass, loading);
		}
		return loading;
	};

	const loadEffects = () => {
		if (!effects) {
			effects = readJsonFile(join(assetsDir, "effects.json")).then((raw) => {
				const ids = Object.keys(effectsFileSchema.parse(raw)).map(Number);
				return new Set(ids.filter((id) => id !== INVALID_PARTICLE));
			});
			effects.catch(() => {
				effects = undefined;
			});
		}
		return effects;
	};

	return {
		hasEffect: async (effectId) => (await loadEffects()).has(effectId),
		item: async (tfClass, defindex) => (await loadClass(tfClass)).get(defindex),
	};
}
