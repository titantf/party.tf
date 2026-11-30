// The TF2 item catalog per class (tools/tf-assets/tf-items.ts writes it) and
// the step from picked items, by definition index, to what the stage puts
// on. Optional: the stage itself only needs model paths.

import { catalogUrl, fetchJsonOnce } from "./assets";
import { HELD_ORDER } from "./classes";
import type { StageItem } from "./dress";

/** One catalog entry, as tools/tf-assets/tf-items.ts writes it. */
export interface CatalogEntry {
	/** Body groups this item sets on the class model: { hat: 1 }. */
	b?: Record<string, number>;
	/** Backpack icon, under materials/ and without .vtf. */
	i?: string;
	/** Model, under models/ and without .mdl. */
	m?: string;
	/** Name, as TF2 shows it. */
	n: string;
	/** primary, secondary, melee, pda, pda2, building, or cosmetic. */
	s: string;
	/** Styles that change the model or hide more. */
	st?: Record<string, { m?: string; b?: Record<string, number> }>;
	/** A weapon worn rather than held: boots, shields, backpacks. */
	w?: 1;
	/** A second model that comes with it (a sheath, a quiver). */
	x?: string;
}

export interface ClassCatalog {
	class: string;
	items: Record<string, CatalogEntry>;
	/** Stock weapon definition index per slot. */
	stock: Partial<Record<string, number>>;
	v: number;
}

export function fetchCatalog(base: string, cls: string): Promise<ClassCatalog> {
	return fetchJsonOnce<ClassCatalog>(catalogUrl(base, cls));
}

/** One picked item: what a loadout stores. */
export interface ItemPick {
	defindex: number;
	paint?: number;
	style?: number;
}

/** The catalog entry of a definition index. */
export function catalogItem(
	catalog: ClassCatalog,
	defindex: number
): CatalogEntry | undefined {
	return catalog.items[String(defindex)];
}

/** The entry with its style laid over. */
export function entryFor(
	catalog: ClassCatalog,
	pick: ItemPick
): CatalogEntry | undefined {
	const entry = catalogItem(catalog, pick.defindex);
	if (!entry) {
		return;
	}
	const style = pick.style === undefined ? undefined : entry.st?.[pick.style];
	if (!style) {
		return entry;
	}
	return { ...entry, b: { ...entry.b, ...style.b }, m: style.m ?? entry.m };
}

function toItems(entry: CatalogEntry, paint?: number): StageItem[] {
	const hide = Object.entries(entry.b ?? {})
		.filter(([, value]) => value > 0)
		.map(([group]) => group);
	const out: StageItem[] = [];
	for (const model of [entry.m, entry.x]) {
		if (model) {
			out.push({ hide, model, paint });
		}
	}
	if (out.length === 0 && hide.length > 0) {
		out.push({ hide, model: "" });
	}
	return out;
}

export interface Outfit {
	/** The slot of the weapon in the merc's hands, for its stand pose. */
	held?: string;
	items: StageItem[];
}

/**
 * What a class wears for a set of picks. The merc holds one weapon, as in
 * TF2's loadout preview: the primary, or the first weapon that is held
 * rather than worn. Worn weapons (boots, shields) and every cosmetic go on
 * too. Empty weapon slots fall back to stock. `hold` puts that slot's
 * weapon in the merc's hands instead, if it is a held one.
 */
export function outfitFor(
	catalog: ClassCatalog,
	picks: readonly ItemPick[],
	hold?: string
): Outfit {
	const items: StageItem[] = [];
	let held: string | undefined;
	const order = hold
		? [hold, ...HELD_ORDER.filter((slot) => slot !== hold)]
		: HELD_ORDER;
	for (const slot of order) {
		const pick = picks.find(
			(candidate) => catalogItem(catalog, candidate.defindex)?.s === slot
		);
		const defindex = pick?.defindex ?? catalog.stock[slot];
		if (defindex === undefined) {
			continue;
		}
		const entry = pick
			? entryFor(catalog, pick)
			: catalogItem(catalog, defindex);
		if (!entry) {
			continue;
		}
		if (entry.w) {
			items.push(...toItems(entry, pick?.paint));
		} else if (!held) {
			held = slot;
			items.push(...toItems(entry, pick?.paint));
		}
	}
	for (const pick of picks) {
		const entry = entryFor(catalog, pick);
		if (entry?.s === "cosmetic") {
			items.push(...toItems(entry, pick.paint));
		}
	}
	return {
		held,
		items: items.filter((item) => item.model || item.hide?.length),
	};
}
