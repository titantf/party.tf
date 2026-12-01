// The TF2 item catalog the board searches and validates against: weapons,
// cosmetics and trade goods from the TF2 asset pipeline's files
// (E:\party-tf\assets, linked into apps/web/public/assets/tf; read by
// catalog-files.ts), indexed by defindex and name.

import {
	KILLSTREAK_NAMES,
	KILLSTREAK_TIERS,
	QUALITIES,
	QUALITY_IDS,
} from "@party.tf/api-client/trading/item-spec";
import type {
	CatalogAttributes,
	CatalogItem,
	CatalogSearch,
} from "@party.tf/api-client/trading/items";
import { PAINTS } from "@party.tf/api-client/trading/paints";

import { readEffects, readEquipment, readTradeGoods } from "./catalog-files";

const DEFAULT_SEARCH_LIMIT = 20;

export interface Catalog {
	attributes: () => CatalogAttributes;
	effectIdByName: (name: string) => number | undefined;
	effectName: (id: number) => string | undefined;
	item: (defindex: number) => CatalogItem | undefined;
	/**
	 * The item with this exact name, with or without a leading "The" (Steam
	 * drops it after a quality word); undefined when none or several share it.
	 */
	itemByName: (name: string) => CatalogItem | undefined;
	search: (query: CatalogSearch) => CatalogItem[];
}

const PUNCTUATION = /[^a-z0-9 ]+/g;
const SPACES = / +/g;

/** Lower case without punctuation, so "bills hat" finds "Bill's Hat". */
function searchText(text: string): string {
	return text
		.toLowerCase()
		.replace(PUNCTUATION, "")
		.replace(SPACES, " ")
		.trim();
}

/** Orders search hits: exact name, then name prefix, then the rest; A to Z within each. */
function rank(name: string, q: string): number {
	if (name === q) {
		return 0;
	}
	return name.startsWith(q) || name.startsWith(`the ${q}`) ? 1 : 2;
}

/** Items by lower-case name; names several items share (stock and upgradeable weapons) map to null. */
function indexNames(
	items: Iterable<CatalogItem>
): Map<string, CatalogItem | null> {
	const byName = new Map<string, CatalogItem | null>();
	for (const item of items) {
		const key = item.name.toLowerCase();
		byName.set(key, byName.has(key) ? null : item);
	}
	return byName;
}

function matches(
	item: CatalogItem,
	query: CatalogSearch,
	text: string | undefined,
	q: string | undefined
): boolean {
	return (
		(!query.class || item.classes.includes(query.class)) &&
		(!query.kind || item.kind === query.kind) &&
		(!query.slot || item.slot === query.slot) &&
		(!q || (text?.includes(q) ?? false))
	);
}

export async function loadCatalog(dir: string): Promise<Catalog> {
	const [items, goods, effectNames] = await Promise.all([
		readEquipment(dir),
		readTradeGoods(dir),
		readEffects(dir),
	]);
	for (const good of goods) {
		if (items.has(good.defindex)) {
			throw new Error(
				`Defindex ${good.defindex} is both equipment and a trade good`
			);
		}
		items.set(good.defindex, good);
	}
	const effectIds = new Map(
		[...effectNames].map(([id, name]) => [name.toLowerCase(), id])
	);
	const byName = indexNames(items.values());
	const findByName = (name: string): CatalogItem | undefined => {
		const key = name.trim().toLowerCase();
		const found = byName.has(key) ? byName.get(key) : byName.get(`the ${key}`);
		return found ?? undefined;
	};

	const sorted = [...items.values()].sort((a, b) =>
		a.name.localeCompare(b.name)
	);
	const searchNames = new Map(
		sorted.map((item) => [item, searchText(item.name)])
	);

	const attributes: CatalogAttributes = {
		effects: [...effectNames].map(([id, name]) => ({ id, name })),
		killstreakTiers: KILLSTREAK_TIERS.filter((tier) => tier > 0).map(
			(tier) => ({ name: KILLSTREAK_NAMES[tier], tier })
		),
		paints: [...PAINTS],
		qualities: QUALITIES.map((name) => ({ id: QUALITY_IDS[name], name })),
	};

	return {
		attributes: () => attributes,
		effectIdByName: (name) => effectIds.get(name.trim().toLowerCase()),
		effectName: (id) => effectNames.get(id),
		item: (defindex) => items.get(defindex),
		itemByName: findByName,
		search(query) {
			const q = query.q ? searchText(query.q) : undefined;
			const hits = sorted.filter((item) =>
				matches(item, query, searchNames.get(item), q)
			);
			if (q) {
				hits.sort(
					(a, b) =>
						rank(searchNames.get(a) ?? "", q) -
						rank(searchNames.get(b) ?? "", q)
				);
			}
			return hits.slice(0, query.limit ?? DEFAULT_SEARCH_LIMIT);
		},
	};
}
