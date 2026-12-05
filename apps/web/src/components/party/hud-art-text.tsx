// A text panel as vgui draws a label: the sample text in the panel's font,
// colour and alignment, wrapping when the label is tall enough for it.

import type { CSSProperties } from "react";

import type { ArtProps } from "./hud-draw-context";
import {
	alignStyle,
	panelColour,
	panelFont,
	textStyle,
	units,
} from "./hud-paint";
import { sampleText } from "./hud-samples";

/** A label tall enough for this many lines of its font wraps its text, as TF2's wrapping labels do. */
const WRAP_LINES = 2.2;

export function PanelText({
	ctx,
	element,
	indent = 0,
	panel,
}: ArtProps & {
	/** Units the game moves the text right at run time (past an avatar). */
	indent?: number;
}) {
	const font = panelFont(panel, ctx.layout);
	const style: CSSProperties = {
		...textStyle(font, panelColour(panel, ctx.layout, ctx.state)),
		...alignStyle(panel.defaults?.textAlignment),
		...(indent > 0 ? { paddingLeft: units(indent) } : {}),
	};
	const part = panel === element ? undefined : panel.def;
	const wraps =
		font !== undefined && panel.frame.tall >= font.size * WRAP_LINES;
	return (
		<span className={wraps ? "is-wrap pt-hb-text" : "pt-hb-text"} style={style}>
			{sampleText(ctx.screen, element.def, part, ctx.state)}
		</span>
	);
}
