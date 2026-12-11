// The editor's work camera: orbit, pan and zoom round the scene with the
// pointer (three's OrbitControls), starting from the shot on screen and kept
// above the floor. It only looks: the scene's shots and every export stay on
// the scene's own camera path.

import type * as Three from "three";

import type { Vec3 } from "./camera";
import type { StageKit } from "./kit";

/** "shot": the scene's camera path. "free": the work camera. */
export const VIEW_IDS = ["shot", "free"] as const;

export type ViewId = (typeof VIEW_IDS)[number];

/** The lowest the work camera goes, in metres over the floor. */
const MIN_EYE = 0.15;
const MIN_DISTANCE = 0.5;
const MAX_DISTANCE = 80;

export interface FreeView {
	readonly active: boolean;
	readonly camera: Three.PerspectiveCamera;
	dispose: () => void;
	/** Takes over from a shot: the work camera where `from` is, looking at
	 * `target`, the pointer orbiting round it. */
	start: (from: Three.PerspectiveCamera, target: Vec3) => void;
	/** Gives the canvas back to the editor's clicks. */
	stop: () => void;
}

export function createFreeView(
	kit: StageKit,
	canvas: HTMLCanvasElement,
	changed: () => void
): FreeView {
	const { OrbitControls, THREE } = kit;
	const camera = new THREE.PerspectiveCamera();
	const controls = new OrbitControls(camera, canvas);
	controls.enabled = false;
	controls.enableDamping = false;
	controls.minDistance = MIN_DISTANCE;
	controls.maxDistance = MAX_DISTANCE;
	// Never under the floor: no looking up from below the look point.
	controls.maxPolarAngle = Math.PI / 2 - 0.02;
	controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
	const onChange = () => {
		if (controls.target.y < 0) {
			controls.target.y = 0;
		}
		if (camera.position.y < MIN_EYE) {
			camera.position.y = MIN_EYE;
		}
		changed();
	};
	controls.addEventListener("change", onChange);

	return {
		get active() {
			return controls.enabled;
		},
		camera,
		dispose() {
			controls.removeEventListener("change", onChange);
			controls.dispose();
		},
		start(from, target) {
			camera.position.copy(from.position);
			camera.quaternion.copy(from.quaternion);
			camera.fov = from.fov;
			camera.near = from.near;
			camera.far = from.far;
			camera.aspect = from.aspect;
			camera.updateProjectionMatrix();
			controls.target.set(...target);
			controls.enabled = true;
			controls.update();
			changed();
		},
		stop() {
			controls.enabled = false;
			changed();
		},
	};
}
