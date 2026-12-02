// The picked element or part: where it is, as TF2 writes it (xpos, ypos,
// wide, tall), typed exactly or nudged; whether it shows; its colour and
// font where it takes them; the element's own settings; and a reset.

import type { HudLayout } from "@party.tf/hud";

import { ColourField } from "./hud-colour-field";
import { CommitField, Group } from "./hud-fields";
import { FontField } from "./hud-font-field";
import {
	type BoardElement,
	type BoardPanel,
	flippedVisible,
} from "./hud-frames";
import {
	type PlacementKey,
	parsePlacement,
	placementText,
} from "./hud-geometry";
import {
	resetElement,
	resetPart,
	setColour,
	setFontStyle,
	setPlacement,
	setVisible,
} from "./hud-layout";
import { rgbaColour } from "./hud-scheme";
import { SettingField } from "./hud-setting-field";
import type { Edit } from "./hud-state";
import { Glyph } from "./parts";

const KEYS: readonly PlacementKey[] = ["xpos", "ypos", "wide", "tall"];

const NUDGES = [
	{ dx: 0, dy: -1, name: "Up" },
	{ dx: -1, dy: 0, name: "Left" },
	{ dx: 1, dy: 0, name: "Right" },
	{ dx: 0, dy: 1, name: "Down" },
] as const;

function Placement({
	edit,
	nudge,
	panel,
}: {
	edit: (change: Edit) => void;
	nudge: (dx: number, dy: number) => void;
	panel: BoardPanel;
}) {
	const text = placementText(panel.defaults, panel.style?.placement);
	return (
		<div className="pt-hb-place">
			<div className="pt-hb-place__keys">
				{KEYS.map((key) => (
					<CommitField
						key={key}
						label={key}
						onCommit={(typed) => {
							const change = parsePlacement(key, typed, panel.frame.parent);
							if (typeof change === "string") {
								return change;
							}
							edit((current) => setPlacement(current, panel.target, change));
						}}
						value={text[key]}
					/>
				))}
			</div>
			<fieldset aria-label="Nudge" className="pt-hud__nudge">
				{NUDGES.map((step) => (
					<button
						aria-label={step.name}
						key={step.name}
						onClick={() => nudge(step.dx, step.dy)}
						type="button"
					>
						<Glyph name="arrow" />
					</button>
				))}
			</fieldset>
		</div>
	);
}

export function Inspect({
	edit,
	element,
	layout,
	nudge,
	panel,
}: {
	edit: (change: Edit) => void;
	element: BoardElement;
	layout: HudLayout;
	nudge: (dx: number, dy: number) => void;
	panel: BoardPanel;
}) {
	const { target } = panel;
	const isPart = panel !== element;
	const tf2Colour = rgbaColour(panel.defaults?.colour);
	return (
		<>
			<div className="pt-hud__now">
				<b>{panel.def.name}</b>
				<span className="pt-cap">
					{isPart ? `${element.def.name}, ` : ""}
					{panel.def.panel.join(" / ")}
				</span>
			</div>

			<Placement edit={edit} nudge={nudge} panel={panel} />

			<label className="pt-switch">
				<input
					checked={panel.shown}
					onChange={() =>
						edit((current) =>
							setVisible(current, target, flippedVisible(panel, current))
						)
					}
					type="checkbox"
				/>
				<i />
				Shown
			</label>

			{panel.def.paint === "none" ? null : (
				<Group title="Colour">
					<ColourField
						label="Colour"
						onChange={(hex) =>
							edit((current) => setColour(current, target, hex))
						}
						tf2={tf2Colour}
						value={panel.style?.colour}
					/>
				</Group>
			)}

			{panel.def.paint === "text" ? (
				<Group title="Font">
					<FontField
						edit={edit}
						face={panel.defaults?.face}
						label="Font"
						layout={layout}
						value={panel.style?.font}
						write={(current, font) => setFontStyle(current, target, font)}
					/>
				</Group>
			) : null}

			{!isPart && element.def.settings.length > 0 ? (
				<Group title="Settings">
					{element.def.settings.map((def) => (
						<SettingField
							def={def}
							edit={edit}
							element={element}
							key={def.id}
							layout={layout}
						/>
					))}
				</Group>
			) : null}

			<button
				className="pt-btn pt-btn--sm"
				onClick={() =>
					edit((current) =>
						isPart
							? resetPart(current, target)
							: resetElement(current, target.screen, target.element)
					)
				}
				type="button"
			>
				{isPart ? "Reset part" : "Reset element"}
			</button>
		</>
	);
}
