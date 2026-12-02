// How a panel is painted on the board, worked out the way the compiled HUD
// draws it. Colour: the state colour the preview state lights (the panels
// the engine's STATE_PANELS names), the panel's own colour, the theme's
// numbers colour on big numbers, the theme's text colour where TF2 uses
// TanLight, then TF2's own. Font: the panel's own style, or TF2's scheme
// font with the theme's role font swapped in.

import {
	type FontSource,
	type FontStyle,
	type HudLayout,
	STATE_PANELS,
	type StateColour,
} from "@party.tf/hud";
import type { SchemeFontDefaults } from "@party.tf/hud/server";
import type { CSSProperties } from "react";

import type { BoardPanel } from "./hud-frames";
import { familyRole, familyStack, fontStack } from "./hud-look";
import type { PreviewState } from "./hud-moment";
import { cssWeight, isTanLight, rgbaColour } from "./hud-scheme";

/** A length in TF2's units: the board sets --u to one unit of its width. */
export function units(value: number): string {
	return `calc(var(--u) * ${value})`;
}

type LitBy = "ammo" | "health" | "uber";

/** The preview states that light a state colour of the theme. */
const STATE_OF: Readonly<Record<LitBy, Partial<Record<string, StateColour>>>> =
	{
		ammo: { low: "ammoLow" },
		health: { buffed: "healthBuffed", low: "healthLow" },
		uber: { full: "uberCharged" },
	};

/** The theme's state colours the preview state lights. */
function litStates(state: PreviewState): StateColour[] {
	return (Object.keys(STATE_OF) as LitBy[]).flatMap((key) => {
		const lit = STATE_OF[key][state[key]];
		return lit ? [lit] : [];
	});
}

function panelName(panel: BoardPanel): string {
	return panel.def.panel.at(-1)?.toLowerCase() ?? "";
}

/** Whether a state colour of the theme lights this panel now. */
export function stateColour(
	panel: BoardPanel,
	layout: HudLayout,
	state: PreviewState
): string | undefined {
	const name = panelName(panel);
	for (const key of litStates(state)) {
		const hex = layout.theme.colours[key];
		const lights = STATE_PANELS[key].some(
			(entry) => entry.toLowerCase() === name
		);
		if (hex && lights) {
			return hex;
		}
	}
}

export function panelColour(
	panel: BoardPanel,
	layout: HudLayout,
	state: PreviewState
): string | undefined {
	const { colours } = layout.theme;
	const lit = stateColour(panel, layout, state);
	if (lit) {
		return lit;
	}
	if (panel.style?.colour) {
		return panel.style.colour;
	}
	if (panel.def.number && colours.numbers) {
		return colours.numbers;
	}
	if (colours.text && isTanLight(panel.defaults?.fgcolor)) {
		return colours.text;
	}
	return rgbaColour(panel.defaults?.colour);
}

export interface PanelFont {
	family: string;
	/** Height in TF2's units. */
	size: number;
	weight: number;
}

function sourceOf(layout: HudLayout, id: string): FontSource | undefined {
	return layout.fonts.find((font) => font.id === id);
}

/** A layout font style as the board draws it. */
export function styleFont(style: FontStyle, layout: HudLayout): PanelFont {
	const source = sourceOf(layout, style.font);
	return {
		family: source ? fontStack(source) : familyStack(""),
		size: style.size,
		weight: style.weight ?? cssWeight(0),
	};
}

/** A TF2 scheme font, with the theme's font for its role swapped in. */
export function faceFont(
	face: SchemeFontDefaults,
	layout: HudLayout
): PanelFont {
	const role = familyRole(face.family);
	const id = role ? layout.theme.fonts[role] : undefined;
	const source = id ? sourceOf(layout, id) : undefined;
	return {
		family: source ? fontStack(source) : familyStack(face.family),
		size: face.tall,
		weight: cssWeight(face.weight),
	};
}

export function panelFont(
	panel: BoardPanel,
	layout: HudLayout
): PanelFont | undefined {
	if (panel.style?.font) {
		return styleFont(panel.style.font, layout);
	}
	const face = panel.defaults?.face;
	return face ? faceFont(face, layout) : undefined;
}

export function textStyle(
	font: PanelFont | undefined,
	colour: string | undefined
): CSSProperties {
	return {
		...(colour ? { color: colour } : {}),
		...(font
			? {
					fontFamily: font.family,
					fontSize: units(font.size),
					fontWeight: font.weight,
				}
			: {}),
	};
}

const HORIZONTAL: Readonly<Record<string, string>> = {
	east: "flex-end",
	west: "flex-start",
};
const VERTICAL: Readonly<Record<string, string>> = {
	north: "flex-start",
	south: "flex-end",
};

/** vgui's textAlignment ("north-west", "center", "east") as flex alignment; west when unset. */
export function alignStyle(alignment: string | undefined): CSSProperties {
	const words = (alignment ?? "west").toLowerCase().split("-");
	const vertical = words.find((word) => word in VERTICAL);
	const horizontal = words.find((word) => word in HORIZONTAL);
	return {
		alignItems: (vertical && VERTICAL[vertical]) || "center",
		justifyContent: (horizontal && HORIZONTAL[horizontal]) || "center",
	};
}
