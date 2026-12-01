// The Easy SFM stage: a scene document played on a canvas. Mercs in their
// loadouts and team skins play their clips on one clock, props stand where
// they were put, the scene stands in a TF2 map or on its background, the
// camera follows its path, in one of the light moods and looks. The clock
// can play, pause and be scrubbed; any second of it can be written out as a
// still, a WebM clip or a GIF. An editor (scene-editor.ts) picks mercs,
// moves and turns them, and looks round with a free camera.
//
//   const stage = await createSfmStage(canvas);
//   const { problems } = await stage.load(scene);
//   stage.play();
//   const png = await stage.still(1920, 1080);

import type { Actor } from "./actor";
import { createBackdrop } from "./backdrop";
import { resolvePath } from "./camera";
import { buildCast, type Cast, type CastChange, castFocus } from "./cast";
import { type ClipInfo, createClipLibrary } from "./clips";
import {
	type ClipOptions,
	exportGif,
	exportStill,
	exportVideo,
	type VideoMethod,
} from "./export";
import type { ViewId } from "./free-view";
import type { LightId } from "./lighting";
import { createLookRenderer, type LookId } from "./look";
import { createMapSet } from "./map-set";
import { fetchMaps, type MapInfo } from "./maps";
import { floorPoint, pickActor } from "./picking";
import { shadowTexture } from "./room";
import { placeMerc } from "./scene-edit";
import {
	parseScene,
	type SceneBackground,
	type SceneDoc,
	type SceneInput,
} from "./scene-schema";
import { createSceneView } from "./sfm-view";
import { createStageCore, type StageCoreOptions } from "./stage-core";

export interface SfmStageOptions extends StageCoreOptions {
	/** Called as a scene loads (with how much of its map is in, from 0 to
	 * 1, while a map loads), is shown, or fails to load. */
	onState?: (state: "loading" | "ready" | "failed", progress?: number) => void;
	/** Called with the clock's second as it moves. */
	onTime?: (seconds: number) => void;
}

/** What did not go as written when a scene loaded; the scene plays anyway. */
export interface SceneLoad {
	problems: string[];
}

/** Export options: the whole scene unless `from` and `to` say otherwise. */
export type SceneClipOptions = Omit<ClipOptions, "from" | "to"> &
	Partial<Pick<ClipOptions, "from" | "to">>;

/** A merc's new mark or facing; what is left out stays. */
export interface MercPlace {
	facing?: number;
	position?: readonly [number, number, number];
}

export interface SfmStage {
	/** The canvas the stage draws on, for an editor to listen to. */
	readonly canvas: HTMLCanvasElement;
	/** Every clip a class can play, for a picker. */
	clips: (cls: string) => Promise<ClipInfo[]>;
	dispose: () => void;
	gif: (options: SceneClipOptions) => Promise<Blob>;
	/** The floor point under a canvas point (client pixels) in stage space:
	 * the map's walkable floor, or the y = 0 plane with no map. */
	groundAt: (
		clientX: number,
		clientY: number
	) => [number, number, number] | null;
	/** Shows a scene (validated, defaults filled in) once all of it is in.
	 * Mercs as they were keep their built actors and only move. */
	load: (scene: SceneInput) => Promise<SceneLoad>;
	/** Every TF2 map the site has, with its spots; none while there are
	 * none. */
	maps: () => Promise<MapInfo[]>;
	pause: () => void;
	/** The id of the merc under a canvas point (client pixels), or null. */
	pick: (clientX: number, clientY: number) => string | null;
	/** Moves or turns one merc at once, without building anyone again; the
	 * camera path frames the cast again unless `reframe` is false (during a
	 * drag). */
	place: (
		id: string,
		place: MercPlace,
		options?: { reframe?: boolean }
	) => void;
	play: () => void;
	readonly playing: boolean;
	/** The scene shown, every default filled in, every move made. */
	readonly scene: SceneDoc | null;
	/** Moves the clock to this second and shows it. */
	seek: (seconds: number) => void;
	/** Rings a merc on the floor in the editor's view, or nobody. */
	select: (id: string | null) => void;
	readonly selected: string | null;
	/** Answers once it shows, with what went wrong or null. */
	setBackground: (background: SceneBackground) => Promise<string | null>;
	setLight: (light: LightId) => void;
	setLook: (look: LookId) => void;
	/** "shot": the scene's camera path. "free": a work camera to orbit, pan
	 * and zoom; exports always use the shot. */
	setView: (view: ViewId) => void;
	/** A PNG of the scene at second `t` (the clock's by default). */
	still: (width: number, height: number, t?: number) => Promise<Blob>;
	/** The clock's second. */
	time: () => number;
	video: (options: SceneClipOptions, method?: VideoMethod) => Promise<Blob>;
	readonly view: ViewId;
}

const FOV = 30;

export async function createSfmStage(
	canvas: HTMLCanvasElement,
	options: SfmStageOptions = {}
): Promise<SfmStage> {
	const core = await createStageCore(canvas, FOV, {
		...options,
		preserveDrawingBuffer: true,
	});
	const { base, kit, renderer, scene } = core;
	const { THREE } = kit;
	const look = createLookRenderer(kit, renderer);
	const library = createClipLibrary(base, core.load, core.classModel);
	const blob = shadowTexture(THREE);
	const backdrop = createBackdrop(kit, scene, () => view.touch());
	const mapSet = createMapSet(kit, scene, core.load, base);

	let shown: SceneDoc | null = null;
	let cast: Cast | null = null;
	let path: { aspect: number; keys: ReturnType<typeof resolvePath> } | null =
		null;
	let clock = 0;
	let playing = false;
	let disposed = false;
	let token = 0;
	let selected: string | null = null;
	/** Loads in turn, so each builds on the cast the one before left. */
	let queue: Promise<unknown> = Promise.resolve();

	const actors = (): readonly Actor[] => cast?.actors ?? [];
	const view = createSceneView(core, look, backdrop, canvas, {
		actors,
		keys(aspect) {
			if (!(shown && cast)) {
				return [];
			}
			if (path?.aspect !== aspect) {
				const all = castFocus(actors());
				const focus = (subject?: string) => {
					const one = actors().find((actor) => actor.merc.id === subject);
					return one ? castFocus([one]) : all;
				};
				path = { aspect, keys: resolvePath(shown.camera.path, focus, aspect) };
			}
			return path.keys;
		},
	});

	/** The animation loop's last timestamp in ms, or null after a pause. */
	let last: number | null = null;
	renderer.setAnimationLoop((now) => {
		const delta = last === null ? 0 : (now - last) / 1000;
		last = now;
		if (!shown) {
			return;
		}
		if (playing) {
			clock = (clock + Math.min(delta, 0.1)) % shown.duration;
			options.onTime?.(clock);
			view.touch();
		}
		if (view.dirty) {
			view.draw(clock);
		}
	});

	/** Puts a new cast on the stage: what it dropped off, what is new on. */
	function apply(change: CastChange) {
		for (const member of change.dropped) {
			look.undress(member.group);
			member.dispose();
		}
		for (const member of change.added) {
			scene.add(member.group);
			look.dress(member.group);
		}
		({ cast } = change);
		path = null;
		if (selected && !actors().some((actor) => actor.merc.id === selected)) {
			select(null);
		}
	}

	/** Why BLU mercs wear RED, or null: the site has no BLU skins yet. */
	async function skinProblem(doc: SceneDoc): Promise<string | null> {
		const blu = doc.mercs.some((merc) => merc.team === "blu");
		return blu && !(await core.skins.has("blu"))
			? "BLU skins are not converted on this site yet, so BLU mercs wear RED"
			: null;
	}

	async function show(doc: SceneDoc, live: () => boolean): Promise<string[]> {
		const maps = doc.map ? await fetchMaps(base) : [];
		const [change, mapProblem, teamProblem] = await Promise.all([
			buildCast(
				{
					base,
					classModel: core.classModel,
					clips: library,
					kit,
					load: core.load,
					scene,
					shadowTexture: blob,
					skins: core.skins,
				},
				doc,
				cast
			),
			mapSet.show(doc.map, maps, (done) => {
				if (live()) {
					options.onState?.("loading", done);
				}
			}),
			skinProblem(doc),
		]);
		if (!live()) {
			for (const member of change.added) {
				member.dispose();
			}
			return change.cast.problems;
		}
		apply(change);
		shown = doc;
		core.lighting.setMap(mapSet.light);
		core.lighting.set(doc.lighting);
		look.set(doc.look);
		view.setFar(mapSet.extent * 2.5);
		const backgroundProblem = await backdrop.set(doc.background, mapSet.sky);
		clock = Math.min(clock, doc.duration);
		view.touch();
		return [
			...change.cast.problems,
			...[mapProblem, teamProblem, backgroundProblem].filter(
				(line) => line !== null
			),
		];
	}

	function load(input: SceneInput): Promise<SceneLoad> {
		token += 1;
		const mine = token;
		const live = () => !disposed && mine === token;
		const doc = parseScene(input);
		options.onState?.("loading");
		const run = queue.then(async (): Promise<SceneLoad> => {
			if (!live()) {
				return { problems: [] };
			}
			try {
				const problems = await show(doc, live);
				if (live()) {
					options.onState?.("ready");
				}
				return { problems };
			} catch (error) {
				if (live()) {
					options.onState?.("failed");
				}
				throw error;
			}
		});
		queue = run.catch(() => undefined);
		return run;
	}

	function range(clipOptions: SceneClipOptions): ClipOptions {
		return {
			...clipOptions,
			from: clipOptions.from ?? 0,
			to: clipOptions.to ?? shown?.duration ?? 0,
		};
	}

	function needScene(): SceneDoc {
		if (!shown) {
			throw new Error("No scene is loaded");
		}
		return shown;
	}

	function needActor(id: string): Actor {
		const actor = actors().find((entry) => entry.merc.id === id);
		if (!actor) {
			throw new Error(`No merc "${id}" is on the stage`);
		}
		return actor;
	}

	function select(id: string | null) {
		selected = id === null ? null : needActor(id).merc.id;
		view.ring.ring(id === null ? null : needActor(id));
		view.touch();
	}

	return {
		canvas,
		clips: library.list,
		dispose() {
			disposed = true;
			token += 1;
			if (cast) {
				for (const group of cast.groups) {
					look.undress(group);
				}
				cast.dispose();
				cast = null;
			}
			view.dispose();
			mapSet.dispose();
			look.dispose();
			backdrop.dispose();
			blob.dispose();
			core.dispose();
		},
		gif(clipOptions) {
			needScene();
			return exportGif(view.recordable, range(clipOptions));
		},
		groundAt(clientX, clientY) {
			const aimed = view.aim(clientX, clientY);
			return mapSet.active
				? mapSet.ground(aimed)
				: floorPoint(aimed.ray.origin, aimed.ray.direction);
		},
		load,
		maps: () => fetchMaps(base),
		pause() {
			playing = false;
		},
		pick(clientX, clientY) {
			return pickActor(view.aim(clientX, clientY), actors());
		},
		place(id, change, placeOptions) {
			const actor = needActor(id);
			shown = placeMerc(needScene(), id, change);
			const merc = shown.mercs.find((entry) => entry.id === id);
			if (merc) {
				actor.place(merc.position, merc.facing);
			}
			if (placeOptions?.reframe !== false) {
				path = null;
			}
			view.touch();
		},
		play() {
			playing = Boolean(shown);
			last = null;
		},
		get playing() {
			return playing;
		},
		get scene() {
			return shown;
		},
		seek(seconds) {
			const { duration } = needScene();
			clock = Math.min(Math.max(seconds, 0), duration);
			options.onTime?.(clock);
			view.touch();
		},
		select,
		get selected() {
			return selected;
		},
		setBackground(background) {
			return backdrop.set(background, mapSet.sky);
		},
		setLight(light) {
			core.lighting.set(light);
			view.touch();
		},
		setLook(next) {
			look.set(next);
			view.touch();
		},
		setView(next) {
			view.setView(next, clock);
		},
		still(width, height, t) {
			needScene();
			return exportStill(view.recordable, t ?? clock, width, height);
		},
		time: () => clock,
		video(clipOptions, method) {
			needScene();
			return exportVideo(view.recordable, range(clipOptions), method);
		},
		get view() {
			return view.view;
		},
	};
}
