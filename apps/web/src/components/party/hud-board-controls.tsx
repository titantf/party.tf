// Under the board: the moment it shows (the class you play, health, ammo
// and Über states, and the game mode on the in-game screen), the preview
// ratio, undo and redo, the grid, and the picked panel's name and place as
// TF2 writes it.

import type { HudLayout, ScreenId } from "@party.tf/hud";

import { ClassPicker } from "./classes";
import type { BoardPanel } from "./hud-frames";
import { placementText } from "./hud-geometry";
import type { History } from "./hud-history";
import { RATIOS } from "./hud-look";
import { type PreviewState, STATE_PICKS } from "./hud-moment";
import { Picks } from "./parts";

/** The picked panel's name and its xpos, ypos, wide and tall. */
function PickedPlace({ panel }: { panel: BoardPanel }) {
	const text = placementText(panel.defaults, panel.style?.placement);
	return (
		<output className="pt-hb-picked">
			{panel.def.name}
			<small>
				{text.xpos} {text.ypos} {text.wide}x{text.tall}
			</small>
		</output>
	);
}

export function BoardControls({
	grid,
	history,
	onGrid,
	onRatio,
	onState,
	picked,
	ratio,
	screen,
	state,
}: {
	grid: boolean;
	history: Pick<History<unknown>, "canRedo" | "canUndo" | "redo" | "undo">;
	onGrid: (on: boolean) => void;
	onRatio: (ratio: HudLayout["ratio"]) => void;
	onState: (state: Partial<PreviewState>) => void;
	picked: BoardPanel | undefined;
	ratio: HudLayout["ratio"];
	screen: ScreenId;
	state: PreviewState;
}) {
	return (
		<div className="pt-hud__layers">
			{screen === "game" ? (
				<div className="pt-hb-states">
					<ClassPicker
						at={state.cls}
						className="pt-hb-classes"
						onPick={(cls) => onState({ cls })}
					/>
					<Picks
						at={state.health}
						label="Health"
						onPick={(health) => onState({ health })}
						options={STATE_PICKS.health}
					/>
					<Picks
						at={state.ammo}
						label="Ammo"
						onPick={(ammo) => onState({ ammo })}
						options={STATE_PICKS.ammo}
					/>
					<Picks
						at={state.uber}
						label="ÜberCharge"
						onPick={(uber) => onState({ uber })}
						options={STATE_PICKS.uber}
					/>
					<Picks
						at={state.objective}
						label="Game mode"
						onPick={(objective) => onState({ objective })}
						options={STATE_PICKS.objective}
					/>
				</div>
			) : null}
			<div className="pt-hb-tools">
				<Picks
					at={ratio}
					label="Aspect ratio"
					onPick={onRatio}
					options={RATIOS}
				/>
				<button
					className="pt-btn pt-btn--sm"
					disabled={!history.canUndo}
					onClick={history.undo}
					title="Ctrl+Z"
					type="button"
				>
					Undo
				</button>
				<button
					className="pt-btn pt-btn--sm"
					disabled={!history.canRedo}
					onClick={history.redo}
					title="Ctrl+Shift+Z"
					type="button"
				>
					Redo
				</button>
				<label className="pt-switch">
					<input
						checked={grid}
						onChange={(event) => onGrid(event.target.checked)}
						type="checkbox"
					/>
					<i />
					Grid
				</label>
				{picked ? <PickedPlace panel={picked} /> : null}
			</div>
		</div>
	);
}
