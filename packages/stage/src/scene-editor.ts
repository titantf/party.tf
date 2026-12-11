// The scene editor on a stage's canvas: press on a merc to pick him and
// drag him over the floor (Escape puts him back), Shift+drag, the wheel
// over him or Q and E (15 degree steps) turn him, Delete takes him away,
// a click on the empty floor drops the pick. In the free view a drag on
// empty space orbits the work camera; on a merc it still moves him. Touch
// works the same: one finger drags a merc, two fingers orbit.
//
// The scene stays the screen's: the editor moves the merc on the stage at
// once and tells the screen where he ended up (onPlace), so the screen can
// keep its document. Every action is also a stage method (place, select)
// for buttons.

import { normalizeFacing } from "./scene-edit";
import type { SfmStage } from "./sfm-stage";

export interface SceneEditorEvents {
	/** A merc was moved or turned and let go there. */
	onPlace: (
		id: string,
		position: [number, number, number],
		facing: number
	) => void;
	/** Delete was pressed with this merc picked. */
	onRemove: (id: string) => void;
	/** The pick changed: a merc's id, or null for nobody. */
	onSelect: (id: string | null) => void;
}

export interface SceneEditor {
	dispose: () => void;
}

/** One turn step of Q and E. */
export const TURN_STEP = Math.PI / 12;
/** Radians a Shift+drag turns per pixel. */
const DRAG_TURN = 0.012;
/** Radians the wheel turns per pixel it scrolls. */
const WHEEL_TURN = 0.003;
/** How far a press may move and still be a click, in pixels. */
const CLICK_SLOP = 5;

interface Drag {
	/** From the merc's mark to the floor point pressed, so he does not jump. */
	grab: [number, number];
	id: string;
	mode: "move" | "turn";
	moved: boolean;
	pointer: number;
	startFacing: number;
	startPosition: [number, number, number];
	startX: number;
}

export function createSceneEditor(
	stage: SfmStage,
	canvas: HTMLCanvasElement,
	events: SceneEditorEvents
): SceneEditor {
	let drag: Drag | null = null;
	/** A press on empty space: a click if it does not move. */
	let press: { x: number; y: number } | null = null;
	const pointers = new Set<number>();
	const previous = {
		tabIndex: canvas.tabIndex,
		touchAction: canvas.style.touchAction,
	};
	canvas.tabIndex = 0;
	canvas.style.touchAction = "none";

	function mercNow(id: string) {
		return stage.scene?.mercs.find((merc) => merc.id === id) ?? null;
	}

	function pickMerc(id: string | null) {
		if (stage.selected !== id) {
			stage.select(id);
			events.onSelect(id);
		}
	}

	function letGo(id: string) {
		const merc = mercNow(id);
		if (merc) {
			stage.place(id, {});
			events.onPlace(id, [...merc.position], merc.facing);
		}
	}

	/** Puts the dragged merc back where the drag started. */
	function cancelDrag() {
		if (!drag) {
			return;
		}
		const { id, pointer, startFacing, startPosition } = drag;
		drag = null;
		if (canvas.hasPointerCapture(pointer)) {
			canvas.releasePointerCapture(pointer);
		}
		stage.place(id, { facing: startFacing, position: startPosition });
	}

	function turn(id: string, by: number) {
		const merc = mercNow(id);
		if (merc) {
			stage.place(id, { facing: normalizeFacing(merc.facing + by) });
			letGo(id);
		}
	}

	function onPointerDown(event: PointerEvent) {
		pointers.add(event.pointerId);
		if (pointers.size > 1) {
			// A second finger: the gesture is the camera's, not a drag.
			cancelDrag();
			press = null;
			return;
		}
		if (event.pointerType === "mouse" && event.button !== 0) {
			return;
		}
		const id = stage.pick(event.clientX, event.clientY);
		if (!id) {
			press = { x: event.clientX, y: event.clientY };
			return;
		}
		const merc = mercNow(id);
		if (!merc) {
			return;
		}
		// The work camera must not orbit while a merc is dragged.
		event.stopImmediatePropagation();
		event.preventDefault();
		canvas.focus({ preventScroll: true });
		pickMerc(id);
		const floor = stage.groundAt(event.clientX, event.clientY);
		drag = {
			grab: floor
				? [floor[0] - merc.position[0], floor[2] - merc.position[2]]
				: [0, 0],
			id,
			mode: event.shiftKey ? "turn" : "move",
			moved: false,
			pointer: event.pointerId,
			startFacing: merc.facing,
			startPosition: [...merc.position],
			startX: event.clientX,
		};
		canvas.setPointerCapture(event.pointerId);
	}

	function onPointerMove(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.pointer) {
			return;
		}
		drag.moved = true;
		if (drag.mode === "turn") {
			const facing =
				drag.startFacing + (event.clientX - drag.startX) * DRAG_TURN;
			stage.place(
				drag.id,
				{ facing: normalizeFacing(facing) },
				{ reframe: false }
			);
			return;
		}
		const floor = stage.groundAt(event.clientX, event.clientY);
		if (floor) {
			stage.place(
				drag.id,
				{
					position: [
						floor[0] - drag.grab[0],
						floor[1],
						floor[2] - drag.grab[1],
					],
				},
				{ reframe: false }
			);
		}
	}

	function onPointerUp(event: PointerEvent) {
		pointers.delete(event.pointerId);
		if (drag && event.pointerId === drag.pointer) {
			const { id, moved } = drag;
			drag = null;
			if (canvas.hasPointerCapture(event.pointerId)) {
				canvas.releasePointerCapture(event.pointerId);
			}
			if (moved) {
				letGo(id);
			}
			return;
		}
		if (
			press &&
			Math.hypot(event.clientX - press.x, event.clientY - press.y) <= CLICK_SLOP
		) {
			pickMerc(null);
		}
		press = null;
	}

	function onPointerCancel(event: PointerEvent) {
		pointers.delete(event.pointerId);
		if (drag && event.pointerId === drag.pointer) {
			cancelDrag();
		}
		press = null;
	}

	function onKeyDown(event: KeyboardEvent) {
		if (event.key === "Escape" && drag) {
			event.preventDefault();
			cancelDrag();
			return;
		}
		const id = stage.selected;
		if (!id || drag) {
			return;
		}
		const key = event.key.toLowerCase();
		if (key === "q" || key === "e") {
			event.preventDefault();
			turn(id, key === "q" ? TURN_STEP : -TURN_STEP);
		} else if (event.key === "Delete" || event.key === "Backspace") {
			event.preventDefault();
			events.onRemove(id);
		}
	}

	function onWheel(event: WheelEvent) {
		const id = stage.selected;
		if (!id || drag || stage.pick(event.clientX, event.clientY) !== id) {
			return;
		}
		// Over the picked merc the wheel turns him, not the camera's zoom.
		event.preventDefault();
		event.stopImmediatePropagation();
		turn(id, -event.deltaY * WHEEL_TURN);
	}

	const capture = { capture: true } as const;
	canvas.addEventListener("pointerdown", onPointerDown, capture);
	canvas.addEventListener("pointermove", onPointerMove);
	canvas.addEventListener("pointerup", onPointerUp);
	canvas.addEventListener("pointercancel", onPointerCancel);
	canvas.addEventListener("keydown", onKeyDown);
	canvas.addEventListener("wheel", onWheel, { capture: true, passive: false });

	return {
		dispose() {
			cancelDrag();
			canvas.removeEventListener("pointerdown", onPointerDown, capture);
			canvas.removeEventListener("pointermove", onPointerMove);
			canvas.removeEventListener("pointerup", onPointerUp);
			canvas.removeEventListener("pointercancel", onPointerCancel);
			canvas.removeEventListener("keydown", onKeyDown);
			canvas.removeEventListener("wheel", onWheel, capture);
			canvas.tabIndex = previous.tabIndex;
			canvas.style.touchAction = previous.touchAction;
		},
	};
}
