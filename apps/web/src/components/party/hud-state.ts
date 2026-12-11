// The builder's working state: the layout with its undo history, kept in
// this browser between visits; the screen on show, the picked panel, the
// moment the preview shows and whether the grid is on.

import type { HudLayout, ScreenId } from "@party.tf/hud";
import { useCallback, useEffect, useState } from "react";

import { useHistory } from "./hud-history";
import { emptyLayout, type Target } from "./hud-layout";
import { type PreviewState, START_STATE } from "./hud-moment";
import { keepLayout, loadKeptLayout } from "./hud-stored";

export type Edit = (layout: HudLayout) => HudLayout;

export function useBuilderState() {
	const history = useHistory<HudLayout>(() => emptyLayout());
	const [loaded, setLoaded] = useState(false);
	const [screen, setScreen] = useState<ScreenId>("game");
	const [selected, setSelected] = useState<Target | undefined>();
	const [preview, setPreview] = useState<PreviewState>(START_STATE);
	const [grid, setGrid] = useState(true);
	const { set } = history;

	// The kept layout is read after the first paint: the server has no storage.
	useEffect(() => {
		const kept = loadKeptLayout();
		if (kept) {
			set(kept, { reset: true });
		}
		setLoaded(true);
	}, [set]);

	useEffect(() => {
		if (loaded) {
			keepLayout(history.value);
		}
	}, [history.value, loaded]);

	/** One change of the layout, one step of undo. */
	const edit = useCallback((change: Edit) => set(change), [set]);

	/** Replaces the layout (a preset, a file) as one step of undo. */
	const load = useCallback(
		(layout: HudLayout) => {
			set(layout);
			setSelected(undefined);
		},
		[set]
	);

	const pickScreen = useCallback((id: ScreenId) => {
		setScreen(id);
		setSelected(undefined);
	}, []);

	return {
		edit,
		grid,
		history,
		layout: history.value,
		load,
		pickScreen,
		preview,
		screen,
		select: setSelected,
		selected,
		setGrid,
		setPreview,
	};
}

export type BuilderState = ReturnType<typeof useBuilderState>;
