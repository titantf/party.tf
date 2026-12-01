// How the Easy SFM stage is seen: the scene's camera path (the shot), or the
// editor's free work camera, with the picked merc's ring; and the same shot
// without the ring for stills, GIFs and WebMs at their own size. Also aims
// the pointer into the scene, for picking a merc or a spot of the floor.

import type * as Three from "three";

import type { Actor } from "./actor";
import type { Backdrop } from "./backdrop";
import { type CameraKey, shotAt, type Vec3 } from "./camera";
import type { Recordable } from "./export";
import { createFreeView, type ViewId } from "./free-view";
import type { LookRenderer } from "./look";
import { aimRay } from "./picking";
import { createSelectionRing, type SelectionRing } from "./selection";
import type { StageCore } from "./stage-core";

/** What the view draws: the scene's shots and its cast. */
export interface ViewSource {
	actors: () => readonly Actor[];
	/** The camera path as shots in a frame of this aspect; none while no
	 * scene is shown. */
	keys: (aspect: number) => CameraKey[];
}

export interface SceneView {
	/** Points a ray through a canvas point from the camera on screen. */
	aim: (clientX: number, clientY: number) => Three.Raycaster;
	/** Wants drawing again: the work camera moved, the canvas resized. */
	readonly dirty: boolean;
	dispose: () => void;
	/** Draws scene second `t` on the canvas as the editor sees it. */
	draw: (t: number) => void;
	/** For the exports: the shot, without the ring, at any size. */
	recordable: Recordable;
	ring: SelectionRing;
	/** How far the cameras see, for a map. */
	setFar: (far: number) => void;
	setView: (view: ViewId, t: number) => void;
	/** Marks the frame as wanting a draw. */
	touch: () => void;
	readonly view: ViewId;
}

/** The nearest the shot camera sees; the farthest it sees at least. */
const NEAR = 0.05;
const MIN_FAR = 100;

export function createSceneView(
	core: StageCore,
	look: LookRenderer,
	backdrop: Backdrop,
	canvas: HTMLCanvasElement,
	source: ViewSource
): SceneView {
	const { camera, kit, renderer, scene } = core;
	const { THREE } = kit;
	let dirty = true;
	let exporting = false;
	let view: ViewId = "shot";
	/** Where the shot camera looks, for the work camera to start round. */
	let target: Vec3 = [0, 1, 0];
	const touch = () => {
		dirty = true;
	};
	const free = createFreeView(kit, canvas, touch);
	const ring = createSelectionRing(THREE, scene);
	const ray = new THREE.Raycaster();

	function aspectNow(): number {
		const size = renderer.getSize(new THREE.Vector2());
		return size.y > 0 ? size.x / size.y : 1;
	}

	/** The shot camera where the path has it at second `t`. */
	function aimShot(t: number, aspect: number) {
		const keys = source.keys(aspect);
		if (keys.length > 0) {
			const shot = shotAt(keys, t);
			camera.position.set(...shot.position);
			camera.lookAt(...shot.target);
			camera.fov = shot.fov;
			({ target } = shot);
		}
		camera.aspect = aspect;
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
	}

	function render(t: number, viewer: Three.PerspectiveCamera, aspect: number) {
		backdrop.fit(aspect);
		ring.follow();
		for (const actor of source.actors()) {
			actor.update(t, viewer);
		}
		look.render(scene, viewer);
	}

	/** The shot at second `t`, at the canvas's size now. */
	function drawAt(t: number) {
		const aspect = aspectNow();
		aimShot(t, aspect);
		render(t, camera, aspect);
	}

	function fit() {
		const { clientHeight, clientWidth } = canvas;
		if (clientWidth && clientHeight && !exporting) {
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
			ring.hide(true);
			const ratio = renderer.getPixelRatio();
			renderer.setPixelRatio(1);
			renderer.setSize(width, height, false);
			return () => {
				renderer.setPixelRatio(ratio);
				exporting = false;
				ring.hide(false);
				fit();
			};
		},
	};

	function eye(): Three.PerspectiveCamera {
		return free.active ? free.camera : camera;
	}

	return {
		aim(clientX, clientY) {
			eye().updateMatrixWorld();
			aimRay(ray, eye(), canvas, clientX, clientY);
			return ray;
		},
		get dirty() {
			return dirty;
		},
		dispose() {
			resizeObserver.disconnect();
			free.dispose();
			ring.dispose();
		},
		draw(t) {
			dirty = false;
			if (!free.active) {
				drawAt(t);
				return;
			}
			const aspect = aspectNow();
			free.camera.aspect = aspect;
			free.camera.updateProjectionMatrix();
			render(t, free.camera, aspect);
		},
		recordable,
		ring,
		setFar(far) {
			for (const each of [camera, free.camera]) {
				each.near = NEAR;
				each.far = Math.max(MIN_FAR, far);
				each.updateProjectionMatrix();
			}
			dirty = true;
		},
		setView(next, t) {
			view = next;
			if (next === "free") {
				aimShot(t, aspectNow());
				free.start(camera, target);
			} else {
				free.stop();
			}
			dirty = true;
		},
		touch,
		get view() {
			return view;
		},
	};
}
