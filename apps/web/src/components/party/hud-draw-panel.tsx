// One panel drawn the way the game draws it: a drawing of its own when TF2
// draws it in code (the kill feed, the class buttons), else by how it paints:
// a label in its scheme font and colour, a progress bar, an image TF2 ships
// (drawn as its shape, since the game's own images stay out of this site),
// or a plain fill.

import type { PanelDef } from "@party.tf/hud";
import type { CSSProperties } from "react";

import { GAME_ART } from "./hud-art-game";
import { Bar, Coin } from "./hud-art-kit";
import { OBJECTIVE_ART } from "./hud-art-objective";
import { SCREEN_ART } from "./hud-art-screens";
import { PanelText } from "./hud-art-text";
import { type ArtProps, panelKey } from "./hud-draw-context";
import type { BoardPanel } from "./hud-frames";
import type { PreviewState } from "./hud-moment";
import { panelColour, units } from "./hud-paint";
import { barFill, isBar, PLAYERS } from "./hud-samples";

const ART = { ...GAME_ART, ...OBJECTIVE_ART, ...SCREEN_ART };

type Shape =
	| "avatar"
	| "blu"
	| "coin"
	| "cross"
	| "cross-bg"
	| "glow"
	| "line"
	| "logo"
	| "low"
	| "marker"
	| "plate"
	| "red"
	| "ring";

const SHAPES: Readonly<Record<string, Shape>> = {
	active: "marker",
	bar: "line",
	blueBg: "blu",
	blueImage: "blu",
	bonus: "glow",
	classImage: "coin",
	cross: "cross",
	crossBg: "cross-bg",
	divider: "line",
	footerLine: "line",
	image: "coin",
	line: "line",
	line2: "line",
	logo: "logo",
	low: "low",
	progress: "ring",
	redBg: "red",
	redImage: "red",
	you: "coin",
};

const AVATAR = /avatar|leader/i;

function shapeOf(def: PanelDef): Shape {
	if (AVATAR.test(def.id)) {
		return "avatar";
	}
	return SHAPES[def.id] ?? "plate";
}

/** An image panel as the shape the game's image has. */
function PanelImage({
	colour,
	def,
	state,
}: {
	colour?: string;
	def: PanelDef;
	state: PreviewState;
}) {
	const shape = shapeOf(def);
	const style = colour ? { color: colour } : undefined;
	if (shape === "coin") {
		return (
			<span className="pt-hb-img pt-hb-img--coin" style={style}>
				<Coin cls={state.cls} />
			</span>
		);
	}
	if (shape === "logo") {
		return (
			<span className="pt-hb-img pt-hb-img--logo" style={style}>
				Team Fortress 2
			</span>
		);
	}
	if (shape === "avatar") {
		const name = PLAYERS[def.id.length % PLAYERS.length];
		return (
			<span className="pt-hb-img pt-hb-img--avatar" style={style}>
				{name.slice(0, 1).toUpperCase()}
			</span>
		);
	}
	return (
		<i
			className={`pt-hb-img pt-hb-img--${shape} is-${state.health}`}
			style={style}
		/>
	);
}

/** An element or a part, drawn by its own drawing or by how it paints. */
export function PanelBody(props: ArtProps) {
	const { ctx, element, panel } = props;
	const part = panel === element ? undefined : panel.def.id;
	const Art = ART[panelKey(ctx.screen, element.def.id, part)];
	if (Art) {
		return <Art {...props} />;
	}
	const colour = panelColour(panel, ctx.layout, ctx.state);
	if (isBar(panel.def)) {
		return <Bar colour={colour} fill={barFill(element.def.id, ctx.state)} />;
	}
	switch (panel.def.paint) {
		case "text":
			return <PanelText {...props} />;
		case "image":
			return <PanelImage colour={colour} def={panel.def} state={ctx.state} />;
		case "fill":
			return (
				<i
					className="pt-hb-img pt-hb-img--fill"
					style={colour ? { color: colour } : undefined}
				/>
			);
		default:
			return null;
	}
}

/** Where a panel sits inside its parent box, in TF2's units. */
export function boxStyle(
	panel: BoardPanel,
	parent?: BoardPanel
): CSSProperties {
	const left = panel.frame.left - (parent?.frame.left ?? 0);
	const top = panel.frame.top - (parent?.frame.top ?? 0);
	return {
		height: units(panel.frame.tall),
		left: units(left),
		top: units(top),
		width: units(panel.frame.wide),
	};
}
