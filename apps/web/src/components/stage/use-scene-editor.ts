"use client";

// An Easy SFM scene being edited, as React state: the scene document, the
// picked merc, the view, the maps on offer and every class's clips, kept
// in step with the stage. Every change goes through the scene-edit helpers
// of @party.tf/stage and is played again on the stage, which only builds
// the mercs that changed; a drag on the canvas (createSceneEditor) moves the
// merc on the stage at once and lands in the document when he is let go.
// The dev page (/dev/sfm) and the Easy SFM screen share this hook.

import {
	addMerc,
	type ClipInfo,
	createSceneEditor,
	type HeldSlot,
	type LightId,
	type LoadoutItem,
	type LookId,
	type MapInfo,
	parseScene,
	placeMerc,
	removeMerc,
	type SceneBackground,
	type SceneDoc,
	type SceneInput,
	type SceneMap,
	type SfmStage,
	setCameraPath,
	setMap,
	setMercClass,
	setMercClip,
	setMercHeld,
	setMercLoadout,
	setMercPose,
	setMercTeam,
	type TeamId,
	type TfClass,
	type ViewId,
} from "@party.tf/stage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface SceneEditorState {
	/** Adds a merc of this class on a free mark; false when the scene is
	 * full. */
	add: (cls: TfClass, team?: TeamId) => boolean;
	/** Every clip each class can play, as far as asked for. */
	clips: Partial<Record<TfClass, ClipInfo[]>>;
	/** True while the stage is playing the scene's latest change. */
	loading: boolean;
	/** The maps the site has, with their spots. */
	maps: MapInfo[];
	/** Asks the stage for a class's clips (once per class). */
	needClips: (cls: TfClass) => void;
	/** What did not go as written when the scene last played. */
	problems: string[];
	remove: (id: string) => void;
	scene: SceneDoc;
	select: (id: string | null) => void;
	selected: string | null;
	setBackground: (background: SceneBackground) => void;
	/** The camera path, as shots keyed in time. */
	setCamera: (path: SceneInput["camera"]["path"]) => void;
	/** Makes that merc another class (stock, idle, a new id); the pick
	 * follows him. */
	setClass: (id: string, cls: TfClass) => void;
	setClip: (id: string, clip: string) => void;
	/** The weapon slot in his hands, or the loadout's own pick (null). */
	setHeld: (id: string, held: HeldSlot | null) => void;
	setLight: (light: LightId) => void;
	setLoadout: (id: string, loadout: readonly LoadoutItem[]) => void;
	setLook: (look: LookId) => void;
	setMap: (map: SceneMap | null) => void;
	/** Holds his clip still at that second (a pose), or plays it (null). */
	setPose: (id: string, freezeAt: number | null) => void;
	setTeam: (id: string, team: TeamId) => void;
	setView: (view: ViewId) => void;
	/** Turns a merc by `by` radians, as Q and E do. */
	turn: (id: string, by: number) => void;
	view: ViewId;
}

function sameScene(a: SceneDoc | null, b: SceneDoc): boolean {
	return a !== null && JSON.stringify(a) === JSON.stringify(b);
}

export function useSceneEditor(
	stage: SfmStage | null,
	initial: SceneInput
): SceneEditorState {
	const [scene, setScene] = useState<SceneDoc>(() => parseScene(initial));
	const [selected, setSelected] = useState<string | null>(null);
	const [view, setViewState] = useState<ViewId>("shot");
	const [maps, setMaps] = useState<MapInfo[]>([]);
	const [clips, setClips] = useState<Partial<Record<TfClass, ClipInfo[]>>>({});
	const [problems, setProblems] = useState<string[]>([]);
	const [loading, setLoading] = useState(false);
	const asked = useRef(new Set<TfClass>());
	/** The latest document, so changes made in a row build on each other. */
	const latest = useRef(scene);
	const picked = useRef(selected);
	picked.current = selected;

	/** Changes the document; answers the new one, or null when the change
	 * was refused (its reason goes to the problems). */
	const update = useCallback(
		(change: (doc: SceneDoc) => SceneDoc): SceneDoc | null => {
			try {
				const next = change(latest.current);
				latest.current = next;
				setScene(next);
				return next;
			} catch (error) {
				setProblems([error instanceof Error ? error.message : String(error)]);
				return null;
			}
		},
		[]
	);

	/** Rings the picked merc once the stage has him; nobody otherwise. */
	const ringPicked = useCallback(() => {
		const shown = stage?.scene;
		if (shown) {
			const id = picked.current;
			stage.select(shown.mercs.some((merc) => merc.id === id) ? id : null);
		}
	}, [stage]);

	// The stage plays every change; one it already shows (a drag let go) is
	// not played again.
	useEffect(() => {
		if (!stage || sameScene(stage.scene, scene)) {
			return;
		}
		let live = true;
		setLoading(true);
		stage
			.load(scene)
			.then((result) => {
				if (live) {
					setProblems(result.problems);
					ringPicked();
				}
			})
			.catch((error: unknown) => {
				if (live) {
					setProblems([error instanceof Error ? error.message : String(error)]);
				}
			})
			.finally(() => {
				if (live) {
					setLoading(false);
				}
			});
		return () => {
			live = false;
		};
	}, [stage, scene, ringPicked]);

	useEffect(() => {
		if (!stage) {
			return;
		}
		let live = true;
		stage.maps().then((found) => live && setMaps(found));
		return () => {
			live = false;
		};
	}, [stage]);

	const remove = useCallback(
		(id: string) => {
			update((doc) => removeMerc(doc, id));
			setSelected((before) => (before === id ? null : before));
		},
		[update]
	);

	// Pointer and keys on the canvas.
	useEffect(() => {
		if (!stage) {
			return;
		}
		const editor = createSceneEditor(stage, stage.canvas, {
			onPlace: (id, position, facing) =>
				update((doc) => placeMerc(doc, id, { facing, position })),
			onRemove: remove,
			onSelect: setSelected,
		});
		return () => editor.dispose();
	}, [stage, update, remove]);

	// The ring follows the pick, also a pick made from a list.
	useEffect(() => {
		if (selected !== undefined) {
			ringPicked();
		}
	}, [selected, ringPicked]);

	const needClips = useCallback(
		(cls: TfClass) => {
			if (!stage || asked.current.has(cls)) {
				return;
			}
			asked.current.add(cls);
			stage
				.clips(cls)
				.then((found) => setClips((before) => ({ ...before, [cls]: found })))
				.catch(() => asked.current.delete(cls));
		},
		[stage]
	);

	const add = useCallback(
		(cls: TfClass, team?: TeamId) => {
			const next = update((doc) => addMerc(doc, { cls, team }));
			if (next) {
				setSelected(next.mercs.at(-1)?.id ?? null);
			}
			return next !== null;
		},
		[update]
	);

	const setClass = useCallback(
		(id: string, cls: TfClass) => {
			const index = latest.current.mercs.findIndex((merc) => merc.id === id);
			const next = update((doc) => setMercClass(doc, id, cls));
			const renamed = next?.mercs[index]?.id;
			if (renamed) {
				setSelected((before) => (before === id ? renamed : before));
			}
		},
		[update]
	);

	const setView = useCallback(
		(next: ViewId) => {
			stage?.setView(next);
			setViewState(next);
		},
		[stage]
	);

	const edits = useMemo(
		() => ({
			setBackground: (background: SceneBackground) =>
				update((doc) => parseScene({ ...doc, background })),
			setCamera: (path: SceneInput["camera"]["path"]) =>
				update((doc) => setCameraPath(doc, path)),
			setClip: (id: string, clip: string) =>
				update((doc) => setMercClip(doc, id, clip)),
			setHeld: (id: string, held: HeldSlot | null) =>
				update((doc) => setMercHeld(doc, id, held)),
			setLight: (lighting: LightId) =>
				update((doc) => parseScene({ ...doc, lighting })),
			setLoadout: (id: string, loadout: readonly LoadoutItem[]) =>
				update((doc) => setMercLoadout(doc, id, loadout)),
			setLook: (look: LookId) => update((doc) => parseScene({ ...doc, look })),
			setMap: (map: SceneMap | null) => update((doc) => setMap(doc, map)),
			setPose: (id: string, freezeAt: number | null) =>
				update((doc) => setMercPose(doc, id, freezeAt)),
			setTeam: (id: string, team: TeamId) =>
				update((doc) => setMercTeam(doc, id, team)),
			turn: (id: string, by: number) =>
				update((doc) => {
					const merc = doc.mercs.find((entry) => entry.id === id);
					return merc ? placeMerc(doc, id, { facing: merc.facing + by }) : doc;
				}),
		}),
		[update]
	);

	return {
		...edits,
		add,
		clips,
		loading,
		maps,
		needClips,
		problems,
		remove,
		scene,
		select: setSelected,
		selected,
		setClass,
		setView,
		view,
	};
}
