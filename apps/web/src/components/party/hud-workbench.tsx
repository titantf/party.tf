// The builder's screen: the screens on top, the board in its frame, the
// moment, the ratio and undo under it, and the side panel. Picking on the
// board opens the picked panel in the side panel; the keys work anywhere
// outside a field.

import { useRef, useState } from "react";

import type { HudCatalogue } from "./hud-api";
import { HudBoard } from "./hud-board";
import { BoardControls } from "./hud-board-controls";
import type { useDownload } from "./hud-download";
import type { FontFiles } from "./hud-fonts";
import { findPanel, screenPanels } from "./hud-frames";
import { screenExtent } from "./hud-geometry";
import { useBoardGesture } from "./hud-gesture";
import { useBuilderKeys } from "./hud-keys";
import { setPlacement, setRatio, type Target } from "./hud-layout";
import { ratioValue, SCREEN_SHORT } from "./hud-look";
import { movePlacement } from "./hud-placing";
import { Side, type SideView } from "./hud-side";
import type { BuilderState } from "./hud-state";
import { Picks } from "./parts";

export function Workbench({
	builder,
	catalogue,
	download,
	files,
}: {
	builder: BuilderState;
	catalogue: HudCatalogue;
	download: ReturnType<typeof useDownload>;
	files: FontFiles;
}) {
	const boardRef = useRef<HTMLDivElement>(null);
	const [view, setView] = useState<SideView>("elements");
	const { edit, history, layout, preview } = builder;
	const screen =
		catalogue.screens.find((entry) => entry.id === builder.screen) ??
		catalogue.screens[0];
	const ratio = ratioValue(layout.ratio);
	const elements = screen
		? screenPanels(screen, catalogue.defaults, layout, ratio)
		: [];
	const first = elements[0]?.target;
	const selected: Target | undefined = builder.selected ?? first;

	function pick(target: Target) {
		builder.select(target);
	}

	function nudge(dx: number, dy: number): boolean {
		const panel = findPanel(elements, selected);
		if (!panel) {
			return false;
		}
		const change = movePlacement(panel, dx, dy);
		edit((current) => setPlacement(current, panel.target, change));
		return true;
	}

	const handlers = useBoardGesture({
		board: boardRef,
		elements,
		extent: screenExtent(ratio),
		grid: builder.grid,
		layout,
		onCommit: history.commit,
		onPick: (target) => {
			pick(target);
			setView("edit");
		},
		onPreview: history.preview,
		selected,
	});

	useBuilderKeys({ nudge, redo: history.redo, undo: history.undo }, true);

	const showState = (state: Partial<typeof preview>) =>
		builder.setPreview((current) => ({ ...current, ...state }));
	const screens = catalogue.screens.map((entry) => ({
		id: entry.id,
		name: SCREEN_SHORT[entry.id],
	}));

	if (!screen) {
		return null;
	}
	return (
		<section className="pt-hud">
			<div className="pt-hud__table">
				<div className="pt-hud-bar">
					<Picks
						at={screen.id}
						className="pt-hb-screens"
						label="Screen"
						onPick={builder.pickScreen}
						options={screens}
					/>
				</div>
				<div className="pt-fit">
					<div className="pt-hud__frame">
						<HudBoard
							boardRef={boardRef}
							ctx={{ layout, screen: screen.id, state: preview }}
							elements={elements}
							grid={builder.grid}
							handlers={handlers}
							ratio={ratio}
							screen={screen}
							selected={selected}
						/>
					</div>
				</div>
				<BoardControls
					grid={builder.grid}
					history={history}
					onGrid={builder.setGrid}
					onRatio={(id) => edit((current) => setRatio(current, id))}
					onState={showState}
					picked={findPanel(elements, selected)}
					ratio={layout.ratio}
					screen={screen.id}
					state={preview}
				/>
			</div>
			<Side
				download={download.state}
				edit={edit}
				elements={elements}
				files={files}
				layout={layout}
				nudge={nudge}
				onDownload={() => download.download(layout)}
				onLoad={builder.load}
				onPick={pick}
				onState={showState}
				onView={setView}
				screen={screen.id}
				selected={selected}
				view={view}
			/>
		</section>
	);
}
