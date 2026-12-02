// What every drawing on the board needs to know: the layout it draws, the
// screen it is on and the moment of the match it shows.

import type { HudLayout, ScreenId } from "@party.tf/hud";
import type { ReactNode } from "react";

import type { BoardElement, BoardPanel } from "./hud-frames";
import type { PreviewState } from "./hud-moment";

export interface DrawContext {
	layout: HudLayout;
	screen: ScreenId;
	state: PreviewState;
}

/** What a drawing of one panel gets: the panel, its element and the context. */
export interface ArtProps {
	ctx: DrawContext;
	element: BoardElement;
	panel: BoardPanel;
}

/** A drawing of one panel, keyed "screen:element" or "screen:element.part". */
export type Art = (props: ArtProps) => ReactNode;

export type ArtTable = Readonly<Record<string, Art>>;

/** The key a panel is filed under in the tables of drawings, sample text and moments. */
export function panelKey(
	screen: string,
	element: string,
	part?: string
): string {
	return part ? `${screen}:${element}.${part}` : `${screen}:${element}`;
}
