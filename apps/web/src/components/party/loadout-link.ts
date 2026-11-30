// A loadout as a link: everything the Loadouts screen shows, written into
// the address so a copied link opens the same merc for anyone. No account
// needed. Items go by TF2 definition index, with paint and style.
//
//   /loadouts?c=soldier&primary=18&cosmetic1=378-pb8383b&light=dusk

import {
	type ItemPick,
	isLightId,
	isTfClass,
	type LightId,
	type TfClass,
	UNUSUAL_EFFECT_IDS,
	type UnusualEffectId,
} from "@party.tf/stage";

import {
	isWeaponSlot,
	type Kit,
	SLOT_IDS,
	type WeaponSlot,
} from "./loadout-kit";

export interface LoadoutLink {
	cls: TfClass;
	effect: UnusualEffectId | "";
	/** The weapon slot in the merc's hands. */
	held: WeaponSlot;
	/** Null while the class still wears what it walked in with. */
	kit: Kit | null;
	light: LightId;
	name: string;
}

export const MAX_LOADOUT_NAME = 60;
/** Where this browser keeps the last loadout it showed, for the lobby. */
const LAST_LOADOUT = "party.tf:loadout";
const PICK = /^(\d{1,7})(?:-p([0-9a-f]{6}))?(?:-s(\d{1,2}))?$/;

function writePick(pick: ItemPick): string {
	const paint =
		pick.paint === undefined
			? ""
			: `-p${pick.paint.toString(16).padStart(6, "0")}`;
	const style = pick.style === undefined ? "" : `-s${pick.style}`;
	return `${pick.defindex}${paint}${style}`;
}

function readPick(text: string | null): ItemPick | undefined {
	const match = text ? PICK.exec(text) : null;
	if (!match) {
		return;
	}
	const [, defindex, paint, style] = match;
	return {
		defindex: Number(defindex),
		...(paint ? { paint: Number.parseInt(paint, 16) } : {}),
		...(style ? { style: Number(style) } : {}),
	};
}

/** The query string of a loadout, without the question mark. */
export function writeLoadout(loadout: LoadoutLink): string {
	const query = new URLSearchParams({ c: loadout.cls });
	for (const slot of SLOT_IDS) {
		const pick = loadout.kit?.[slot];
		if (pick) {
			query.set(slot, writePick(pick));
		}
	}
	if (loadout.kit && Object.keys(loadout.kit).length === 0) {
		query.set("bare", "1");
	}
	if (loadout.held !== "primary") {
		query.set("held", loadout.held);
	}
	if (loadout.light !== "studio") {
		query.set("light", loadout.light);
	}
	if (loadout.effect) {
		query.set("effect", loadout.effect);
	}
	if (loadout.name) {
		query.set("name", loadout.name);
	}
	return query.toString();
}

/** The loadout a query string holds, or null when it names no class.
 * Anything it leaves out, or writes wrongly, falls back to the default. */
export function readLoadout(search: string): LoadoutLink | null {
	const query = new URLSearchParams(search);
	const cls = query.get("c") ?? "";
	if (!isTfClass(cls)) {
		return null;
	}
	const kit: Kit = {};
	for (const slot of SLOT_IDS) {
		const pick = readPick(query.get(slot));
		if (pick) {
			kit[slot] = pick;
		}
	}
	const named = Object.keys(kit).length > 0 || query.get("bare") === "1";
	const held = query.get("held") ?? "";
	const light = query.get("light") ?? "";
	const effect = query.get("effect");
	return {
		cls,
		effect: UNUSUAL_EFFECT_IDS.find((id) => id === effect) ?? "",
		held: isWeaponSlot(held) ? held : "primary",
		kit: named ? kit : null,
		light: isLightId(light) ? light : "studio",
		name: (query.get("name") ?? "").slice(0, MAX_LOADOUT_NAME),
	};
}

/** Keeps a loadout's query string as this browser's own merc. */
export function rememberLoadout(query: string): void {
	try {
		window.localStorage.setItem(LAST_LOADOUT, query);
	} catch {
		// Storage is off (private mode): the lobby shows the stock merc.
	}
}

/** The merc this browser last dressed, or null. */
export function recallLoadout(): LoadoutLink | null {
	try {
		const query = window.localStorage.getItem(LAST_LOADOUT);
		return query ? readLoadout(query) : null;
	} catch {
		return null;
	}
}
