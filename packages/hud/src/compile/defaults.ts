// Where TF2 puts every catalogue element by default: what the builder draws
// before the user moves anything, read from the same base the compiler uses,
// with the scheme font and colour each panel names resolved.

import type { HudBase } from "../base/base-dir";
import { claimedPanels, HUD_SCREENS, partFile } from "../catalogue";
import type { PanelDef, PanelRef, ScreenId } from "../catalogue/types";
import { findValue } from "../vdf/model";
import { BaseView } from "./base-view";
import { type SchemeFontDefaults, SchemeLookup } from "./scheme-defaults";

const KEYS = [
	"xpos",
	"ypos",
	"wide",
	"tall",
	"visible",
	"font",
	"fgcolor",
	"textAlignment",
] as const;

export type PanelDefaults = Partial<Record<(typeof KEYS)[number], string>> & {
	/** `fgcolor` as "R G B A", a scheme colour name resolved. */
	colour?: string;
	/** The scheme font that `font` names. */
	face?: SchemeFontDefaults;
};

export interface ElementDefaults extends PanelDefaults {
	parts: Record<string, PanelDefaults>;
}

export type HudDefaults = Record<ScreenId, Record<string, ElementDefaults>>;

function read(
	base: BaseView,
	scheme: SchemeLookup,
	ref: PanelRef,
	def: PanelDef
): PanelDefaults | undefined {
	const panel = def.create ? undefined : base.panel(ref);
	if (!(panel || def.create)) {
		return;
	}
	const values: PanelDefaults = {};
	for (const key of KEYS) {
		const value = panel ? findValue(panel, key) : def.create?.[key];
		if (value !== undefined) {
			values[key] = value;
		}
	}
	const face = values.font && scheme.font(ref.file, values.font);
	const colour = values.fgcolor && scheme.colour(ref.file, values.fgcolor);
	return {
		...values,
		...(face ? { face } : {}),
		...(colour ? { colour } : {}),
	};
}

/** The default keys of every element and part, as TF2 reads them on Windows. */
export function describeDefaults(hudBase: HudBase): HudDefaults {
	const base = new BaseView(hudBase);
	const scheme = new SchemeLookup(base);
	const out = {} as HudDefaults;
	for (const screen of HUD_SCREENS) {
		const elements: Record<string, ElementDefaults> = {};
		for (const def of screen.elements) {
			const parts: Record<string, PanelDefaults> = {};
			for (const part of def.parts) {
				const ref = { file: partFile(def, part), panel: part.panel };
				parts[part.id] = read(base, scheme, ref, part) ?? {};
			}
			elements[def.id] = { ...read(base, scheme, def, def), parts };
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
