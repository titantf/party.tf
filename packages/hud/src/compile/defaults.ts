// Where TF2 puts every catalogue element by default: what the builder draws
// before the user moves anything, read from the same base the compiler uses.

import type { HudBase } from "../base/base-dir";
import { claimedPanels, HUD_SCREENS, partFile } from "../catalogue";
import type { PanelDef, PanelRef, ScreenId } from "../catalogue/types";
import { findValue } from "../vdf/model";
import { BaseView } from "./base-view";

const KEYS = [
	"xpos",
	"ypos",
	"wide",
	"tall",
	"visible",
	"font",
	"fgcolor",
] as const;

export type PanelDefaults = Partial<Record<(typeof KEYS)[number], string>>;

export interface ElementDefaults extends PanelDefaults {
	parts: Record<string, PanelDefaults>;
}

export type HudDefaults = Record<ScreenId, Record<string, ElementDefaults>>;

function read(
	base: BaseView,
	ref: PanelRef,
	def: PanelDef
): PanelDefaults | undefined {
	const panel = def.create ? undefined : base.panel(ref);
	const values: PanelDefaults = {};
	for (const key of KEYS) {
		const value = panel ? findValue(panel, key) : def.create?.[key];
		if (value !== undefined) {
			values[key] = value;
		}
	}
	return panel || def.create ? values : undefined;
}

/** The default keys of every element and part, as TF2 reads them on Windows. */
export function describeDefaults(hudBase: HudBase): HudDefaults {
	const base = new BaseView(hudBase);
	const out = {} as HudDefaults;
	for (const screen of HUD_SCREENS) {
		const elements: Record<string, ElementDefaults> = {};
		for (const def of screen.elements) {
			const parts: Record<string, PanelDefaults> = {};
			for (const part of def.parts) {
				parts[part.id] =
					read(base, { file: partFile(def, part), panel: part.panel }, part) ??
					{};
			}
			elements[def.id] = { ...read(base, def, def), parts };
		}
		out[screen.id] = elements;
	}
	return out;
}

/**
 * Catalogue panels the base does not have, as "file: path" lines. Empty when
 * the catalogue matches this TF2 patch; a test keeps it that way.
 */
export function missingPanels(hudBase: HudBase): string[] {
	const base = new BaseView(hudBase);
	return HUD_SCREENS.flatMap((screen) => screen.elements)
		.flatMap(claimedPanels)
		.filter(({ owner, ref }) => !(owner.create || base.panel(ref)))
		.map(({ ref }) => `${ref.file}: ${ref.panel.join("/")}`);
}
