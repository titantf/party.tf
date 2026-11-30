// The Easy SFM stage: a scene document played on a canvas. Mercs in their
// loadouts play their clips on one clock, props stand where they were put,
// the camera follows its path, in one of the light moods and looks. The
// clock can play, pause and be scrubbed; any second of it can be written
// out as a still, a WebM clip or a GIF.
//
//   const stage = await createSfmStage(canvas);
//   const { problems } = await stage.load(scene);
//   stage.play();
//   const png = await stage.still(1920, 1080);

import type * as Three from "three";
import { type CameraKey, type Focus, resolvePath, shotAt } from "./camera";
import { verticalGradient } from "./canvas";
import { buildCast, type Cast, castFocus } from "./cast";
import { type ClipInfo, createClipLibrary } from "./clips";
import {
	type ClipOptions,
	exportGif,
	exportStill,
	exportVideo,
	type Recordable,
	type VideoMethod,
} from "./export";
import type { LightId } from "./lighting";
import { createLookRenderer, type LookId } from "./look";
import { shadowTexture } from "./room";
import {
	parseScene,
	type SceneBackground,
	type SceneDoc,
	type SceneInput,
} from "./scene-schema";
import { createStageCore, type StageCoreOptions } from "./stage-core";

export interface SfmStageOptions extends StageCoreOptions {
	/** Called as a scene loads, is shown, or fails to load. */
	onState?: (state: "loading" | "ready" | "failed") => void;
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

export interface SfmStage {
	/** Every clip a class can play, for a picker. */
	clips: (cls: string) => Promise<ClipInfo[]>;
	dispose: () => void;
	gif: (options: SceneClipOptions) => Promise<Blob>;
	/** Shows a scene (validated, defaults filled in) once all of it is in. */
	load: (scene: SceneInput) => Promise<SceneLoad>;
	pause: () => void;
	play: () => void;
	readonly playing: boolean;
	/** The scene shown, every default filled in. */
	readonly scene: SceneDoc | null;
	/** Moves the clock to this second and shows it. */
	seek: (seconds: number) => void;
	setBackground: (background: SceneBackground) => void;
	setLight: (light: LightId) => void;
	setLook: (look: LookId) => void;
	/** A PNG of the scene at second `t` (the clock's by default). */
	still: (width: number, height: number, t?: number) => Promise<Blob>;
	/** The clock's second. */
	time: () => number;
	video: (options: SceneClipOptions, method?: VideoMethod) => Promise<Blob>;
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
	const { base, camera, kit, renderer, scene } = core;
	const { THREE } = kit;
	const look = createLookRenderer(kit, renderer);
	const library = createClipLibrary(base, core.load, core.classModel);
	const blob = shadowTexture(THREE);

	let shown: SceneDoc | null = null;
	let cast: Cast | null = null;
	/** What the camera's presets frame: the whole cast, or one merc by id. */
	let focus: ((subject?: string) => Focus) | null = null;
	let path: { aspect: number; keys: CameraKey[] } | null = null;
	let backdrop: Three.Texture | null = null;
	let clock = 0;
	let playing = false;
	let dirty = true;
	let exporting = false;
	let disposed = false;
	let token = 0;

	function aspectNow(): number {
		const size = renderer.getSize(new THREE.Vector2());
		return size.y > 0 ? size.x / size.y : 1;
	}

	function keysFor(aspect: number): CameraKey[] {
		if (!(shown && focus)) {
			return [];
		}
		if (path?.aspect !== aspect) {
			path = { aspect, keys: resolvePath(shown.camera.path, focus, aspect) };
		}
		return path.keys;
	}

	function drawAt(t: number) {
		const aspect = aspectNow();
		const keys = keysFor(aspect);
		if (keys.length > 0) {
			const shot = shotAt(keys, t);
			camera.position.set(...shot.position);
			camera.lookAt(...shot.target);
			camera.fov = shot.fov;
		}
		camera.aspect = aspect;
		camera.updateProjectionMatrix();
		for (const actor of cast?.actors ?? []) {
			actor.update(t, camera);
		}
		look.render(scene, camera);
	}

	function fit() {
		const { clientHeight, clientWidth } = canvas;
		if (clientWidth && clientHeight) {
			renderer.setSize(clientWidth, clientHeight, false);
			dirty = true;
		}
	}
	const resizeObserver = new ResizeObserver(fit);
	resizeObserver.observe(canvas);
	fit();

	const recordable: Recordable = {
		canvas,
		drawAt,
		resize(width, height) {
			exporting = true;
			const ratio = renderer.getPixelRatio();
			renderer.setPixelRatio(1);
			renderer.setSize(width, height, false);
			return () => {
				renderer.setPixelRatio(ratio);
				fit();
				exporting = false;
			};
		},
	};

	/** The animation loop's last timestamp in ms, or null after a pause. */
	let last: number | null = null;
	renderer.setAnimationLoop((now) => {
		const delta = last === null ? 0 : (now - last) / 1000;
		last = now;
		if (exporting || !shown) {
			return;
		}
		if (playing) {
			clock = (clock + Math.min(delta, 0.1)) % shown.duration;
			options.onTime?.(clock);
			dirty = true;
		}
		if (dirty) {
			dirty = false;
			drawAt(clock);
		}
	});

	function setBackground(background: SceneBackground) {
		backdrop?.dispose();
		backdrop = null;
		if (background.kind === "color") {
			scene.background = new THREE.Color(background.color);
		} else if (background.kind === "gradient") {
			backdrop = new THREE.CanvasTexture(
				verticalGradient(256, background.top, background.bottom)
			);
			backdrop.colorSpace = THREE.SRGBColorSpace;
			scene.background = backdrop;
		} else {
			scene.background = null;
		}
		dirty = true;
	}

	function clear() {
		if (cast) {
			for (const group of cast.groups) {
				look.undress(group);
			}
			cast.dispose();
			cast = null;
		}
	}

	async function load(input: SceneInput): Promise<SceneLoad> {
		token += 1;
		const mine = token;
		const live = () => !disposed && mine === token;
		options.onState?.("loading");
		try {
			const doc = parseScene(input);
			const next = await buildCast(
				{
					base,
					classModel: core.classModel,
					clips: library,
					kit,
					load: core.load,
					scene,
					shadowTexture: blob,
				},
				doc
			);
			if (!live()) {
				next.dispose();
				return { problems: next.problems };
			}
			clear();
			cast = next;
			for (const group of next.groups) {
				scene.add(group);
				look.dress(group);
			}
			shown = doc;
			const all = castFocus(next.actors);
			focus = (subject) => {
				const one = next.actors.find((actor) => actor.merc.id === subject);
				return one ? castFocus([one]) : all;
			};
			path = null;
			core.lighting.set(doc.lighting);
			look.set(doc.look);
			setBackground(doc.background);
			clock = Math.min(clock, doc.duration);
			dirty = true;
			options.onState?.("ready");
			return { problems: next.problems };
		} catch (error) {
			if (live()) {
				options.onState?.("failed");
			}
			throw error;
		}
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

	return {
		clips: library.list,
		dispose() {
			disposed = true;
			token += 1;
			resizeObserver.disconnect();
			clear();
			look.dispose();
			backdrop?.dispose();
			blob.dispose();
			core.dispose();
		},
		gif(clipOptions) {
			needScene();
			return exportGif(recordable, range(clipOptions));
		},
		load,
		pause() {
			playing = false;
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
			dirty = true;
		},
		setBackground,
		setLight(light) {
			core.lighting.set(light);
			dirty = true;
		},
		setLook(next) {
			look.set(next);
			dirty = true;
		},
		still(width, height, t) {
			needScene();
			return exportStill(recordable, t ?? clock, width, height);
		},
		time: () => clock,
		video(clipOptions, method) {
			needScene();
			return exportVideo(recordable, range(clipOptions), method);
		},
	};
}
