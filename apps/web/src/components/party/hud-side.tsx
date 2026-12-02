// The side panel: the screen's elements, the picked one, and the whole
// HUD's style, as three views over one scrolling body, with Download HUD
// pinned under them.

import type { HudLayout, ScreenId } from "@party.tf/hud";

import type { DownloadState } from "./hud-download";
import { ElementList } from "./hud-element-list";
import type { FontFiles } from "./hud-fonts";
import { type BoardElement, findPanel } from "./hud-frames";
import { Inspect } from "./hud-inspect";
import type { Target } from "./hud-layout";
import type { PreviewState } from "./hud-moment";
import type { Edit } from "./hud-state";
import { StylePanel } from "./hud-style-panel";
import { Picks } from "./parts";

export type SideView = "elements" | "edit" | "style";

const VIEWS: readonly { id: SideView; name: string }[] = [
	{ id: "elements", name: "Elements" },
	{ id: "edit", name: "Edit" },
	{ id: "style", name: "Style" },
];

export function Side({
	download,
	edit,
	elements,
	files,
	layout,
	nudge,
	onDownload,
	onLoad,
	onPick,
	onState,
	onView,
	screen,
	selected,
	view,
}: {
	download: DownloadState;
	edit: (change: Edit) => void;
	elements: readonly BoardElement[];
	files: FontFiles;
	layout: HudLayout;
	nudge: (dx: number, dy: number) => void;
	onDownload: () => void;
	onLoad: (layout: HudLayout) => void;
	onPick: (target: Target) => void;
	onState: (state: Partial<PreviewState>) => void;
	onView: (view: SideView) => void;
	screen: ScreenId;
	selected: Target | undefined;
	view: SideView;
}) {
	const panel = findPanel(elements, selected);
	const element = elements.find((entry) => entry.def.id === selected?.element);
	const busy = download.status === "busy";
	return (
		<aside className="pt-hb-side pt-panel pt-side pt-side--pinned">
			<Picks
				at={view}
				className="pt-hb-views"
				label="Panel"
				onPick={onView}
				options={VIEWS}
			/>
			<div className="pt-hud__inspect pt-scroll pt-side__body">
				{view === "elements" ? (
					<ElementList
						edit={edit}
						elements={elements}
						onPick={onPick}
						selected={selected}
					/>
				) : null}
				{view === "edit" && panel && element ? (
					<Inspect
						edit={edit}
						element={element}
						layout={layout}
						nudge={nudge}
						panel={panel}
					/>
				) : null}
				{view === "style" ? (
					<StylePanel
						edit={edit}
						files={files}
						layout={layout}
						onLoad={onLoad}
						onState={onState}
						screen={screen}
					/>
				) : null}
			</div>
			<div className="pt-hb-export">
				{download.status === "failed" ? (
					<p className="pt-hb-problem" role="alert">
						{download.message}
					</p>
				) : null}
				<button
					aria-busy={busy}
					className="pt-btn pt-btn--tool pt-hud__export"
					disabled={busy}
					onClick={onDownload}
					type="button"
				>
					{busy ? "Building..." : "Download HUD"}
				</button>
			</div>
		</aside>
	);
}
