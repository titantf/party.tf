// The board: one game frame with the HUD drawn on it. Every element of the
// screen sits where the layout (or TF2) puts it for the preview ratio, with
// its parts. What the moment of the match shows is drawn; the rest is an
// outline you can still pick, and draws once picked. With gesture handlers
// the board picks, drags and resizes; without, it is a still picture (the
// presets' previews).

import type { ScreenDef } from "@party.tf/hud";
import type { CSSProperties, PointerEvent, RefObject } from "react";

import type { DrawContext } from "./hud-draw-context";
import { boxStyle, PanelBody } from "./hud-draw-panel";
import {
	type BoardElement,
	type BoardPanel,
	drawOrder,
	findPanel,
	isContainer,
	partOrder,
} from "./hud-frames";
import type { Extent } from "./hud-geometry";
import { placementText, screenExtent } from "./hud-geometry";
import { sameTarget, type Target } from "./hud-layout";
import { inMoment } from "./hud-moment";
import { HANDLES } from "./hud-placing";
import { Pic } from "./pic";

type Look = "drawn" | "outline" | "hidden";

/** Room the picked panel's tag needs above it and to its right, in units. */
const TAG_ROOM = 30;
const TAG_WIDTH = 200;

/** How the board shows a panel: drawn, as an outline, or not at all. */
function lookOf(
	panel: BoardPanel,
	ctx: DrawContext,
	picked: boolean,
	parentDrawn = true
): Look {
	if (!panel.shown) {
		return "hidden";
	}
	const moment = inMoment(
		ctx.screen,
		panel.target,
		panel.defaults?.visible,
		ctx.state
	);
	const wanted = moment || picked || panel.style?.visible === true;
	return wanted && parentDrawn ? "drawn" : "outline";
}

function ElementBox({
	ctx,
	element,
	extent,
	selected,
	still,
}: {
	ctx: DrawContext;
	element: BoardElement;
	extent: Extent;
	selected: Target | undefined;
	still: boolean;
}) {
	const open = selected?.element === element.def.id;
	const look = lookOf(element, ctx, open);
	if (still && look !== "drawn") {
		return null;
	}
	const classes = [
		"pt-hb-el",
		`pt-hb-el--${element.def.kind}`,
		`is-${look}`,
		isContainer(element.frame, extent) ? "is-container" : "",
		open ? "is-open" : "",
	];
	return (
		<div
			className={classes.join(" ").trim()}
			data-element={element.def.id}
			data-screen={ctx.screen}
			style={boxStyle(element)}
		>
			{look === "drawn" ? (
				<PanelBody ctx={ctx} element={element} panel={element} />
			) : null}
			{partOrder(element.parts).map((part) => {
				const partLook = lookOf(
					part,
					ctx,
					sameTarget(part.target, selected),
					look === "drawn"
				);
				const visible = partLook === "drawn" || (open && !still);
				return visible ? (
					<div
						className={`pt-hb-part is-${partLook}`}
						data-part={part.def.id}
						key={part.def.id}
						style={boxStyle(part, element)}
					>
						{partLook === "drawn" ? (
							<PanelBody ctx={ctx} element={element} panel={part} />
						) : null}
					</div>
				) : null;
			})}
		</div>
	);
}

/** The picked panel's outline, its name and position, and its resize handles. */
function Picked({ extent, panel }: { extent: Extent; panel: BoardPanel }) {
	const text = placementText(panel.defaults, panel.style?.placement);
	const { frame } = panel;
	const classes = [
		"pt-hb-pick",
		frame.top < TAG_ROOM ? "is-top" : "",
		frame.left + TAG_WIDTH > extent.wide ? "is-right" : "",
	];
	return (
		<div className={classes.join(" ").trim()} style={boxStyle(panel)}>
			<span className="pt-hb-pick__tag">
				{panel.def.name}
				<small>
					{text.xpos} {text.ypos} {text.wide}x{text.tall}
				</small>
			</span>
			{HANDLES.map((edges) => (
				<i
					className={`pt-hb-pick__handle is-${edges.replace(" ", "-")}`}
					data-edges={edges}
					key={edges}
				/>
			))}
		</div>
	);
}

/** Your weapon in first person, under the HUD; see-through with the switch. */
function Viewmodel({ clear }: { clear: boolean }) {
	return (
		<svg
			aria-hidden="true"
			className={`pt-hb-viewmodel${clear ? "is-clear" : ""}`}
			preserveAspectRatio="none"
			viewBox="0 0 200 140"
		>
			<path d="M18 60 150 6l14 34L42 112Z" fill="#4b4642" />
			<path d="M18 60l24 52-10 6-22-50Z" fill="#2a2725" />
			<path d="M96 70h44l40 70H100Z" fill="#c4956a" />
			<path d="M120 80l16-6 10 22-16 6Z" fill="#33302c" />
		</svg>
	);
}

export interface BoardHandlers {
	onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
	onPointerDown: (event: PointerEvent<HTMLElement>) => void;
	onPointerMove: (event: PointerEvent<HTMLElement>) => void;
	onPointerUp: (event: PointerEvent<HTMLElement>) => void;
}

export function HudBoard({
	boardRef,
	ctx,
	elements,
	grid = false,
	handlers,
	ratio,
	screen,
	selected,
}: {
	boardRef?: RefObject<HTMLDivElement | null>;
	ctx: DrawContext;
	elements: readonly BoardElement[];
	grid?: boolean;
	/** Pointer handlers; a board without them is a still picture. */
	handlers?: BoardHandlers;
	ratio: number;
	screen: ScreenDef;
	selected?: Target;
}) {
	const extent = screenExtent(ratio);
	const still = !handlers;
	const picked = still ? undefined : findPanel(elements, selected);
	const style = {
		"--hud-ratio": ratio,
		"--hud-units": extent.wide,
		aspectRatio: String(ratio),
	} as CSSProperties;
	const classes = [
		"pt-hud-board",
		grid ? "has-grid" : "",
		still ? "is-still" : "",
	];
	return (
		<div
			className={classes.join(" ").trim()}
			data-board={screen.id}
			ref={boardRef}
			style={style}
			{...handlers}
		>
			<Pic
				alt=""
				className="pt-hud-board__set"
				eager={!still}
				kind="map"
				src={`/assets/maps/${screen.set}.webp`}
			/>
			<div className="pt-hb">
				{screen.id === "game" ? (
					<Viewmodel clear={ctx.layout.toggles.transparent} />
				) : null}
				{drawOrder(elements).map((element) => (
					<ElementBox
						ctx={ctx}
						element={element}
						extent={extent}
						key={element.def.id}
						selected={still ? undefined : selected}
						still={still}
					/>
				))}
				{picked ? <Picked extent={extent} panel={picked} /> : null}
			</div>
			{grid ? (
				<span aria-hidden="true" className="pt-hud-board__guide" />
			) : null}
		</div>
	);
}
