// The builder's keys: Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes, and the
// arrow keys nudge the picked panel by one unit (ten with Shift). Keys typed
// into a field stay with the field.

import { useEffect, useRef } from "react";

export interface BuilderKeys {
	/** Moves the picked panel; false when nothing is picked. */
	nudge: (dx: number, dy: number) => boolean;
	redo: () => void;
	undo: () => void;
}

const ARROWS: Readonly<Record<string, [number, number]>> = {
	ArrowDown: [0, 1],
	ArrowLeft: [-1, 0],
	ArrowRight: [1, 0],
	ArrowUp: [0, -1],
};

const BIG_NUDGE = 10;

function typing(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) {
		return false;
	}
	return (
		target.isContentEditable ||
		target.matches(
			"input:not([type=checkbox]):not([type=radio]), textarea, select"
		)
	);
}

/** Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redoes; true when the key was one. */
function historyKey(event: KeyboardEvent, keys: BuilderKeys): boolean {
	const key = event.key.toLowerCase();
	if (key === "z" && !event.shiftKey) {
		keys.undo();
		return true;
	}
	if (key === "z" || key === "y") {
		keys.redo();
		return true;
	}
	return false;
}

/** An arrow nudges the picked panel; true when something moved. */
function nudgeKey(event: KeyboardEvent, keys: BuilderKeys): boolean {
	const arrow = ARROWS[event.key];
	if (!arrow || event.altKey) {
		return false;
	}
	const step = event.shiftKey ? BIG_NUDGE : 1;
	return keys.nudge(arrow[0] * step, arrow[1] * step);
}

/** Listens on the window while the builder is open. */
export function useBuilderKeys(keys: BuilderKeys, enabled: boolean): void {
	const live = useRef(keys);
	useEffect(() => {
		live.current = keys;
	});

	useEffect(() => {
		if (!enabled) {
			return;
		}
		const onKey = (event: KeyboardEvent) => {
			if (typing(event.target)) {
				return;
			}
			const handled =
				event.ctrlKey || event.metaKey
					? historyKey(event, live.current)
					: nudgeKey(event, live.current);
			if (handled) {
				event.preventDefault();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [enabled]);
}
