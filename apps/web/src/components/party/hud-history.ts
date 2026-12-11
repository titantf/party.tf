// Undo and redo over one value. A change is either a step of its own, or a
// live preview inside a gesture (a drag), which becomes one step when the
// gesture ends, so a whole drag undoes at once.

import { useCallback, useRef, useState } from "react";

const MAX_STEPS = 200;

interface Timeline<T> {
	future: readonly T[];
	past: readonly T[];
	present: T;
}

export interface History<T> {
	canRedo: boolean;
	canUndo: boolean;
	/** Ends a gesture: one step back to where it started, if anything changed. */
	commit: () => void;
	/** Shows a value during a gesture without making a step. */
	preview: (next: T) => void;
	redo: () => void;
	/** Makes a step, or replaces the whole timeline when reset is set. */
	set: (next: T | ((current: T) => T), options?: { reset?: boolean }) => void;
	undo: () => void;
	value: T;
}

export function useHistory<T>(initial: () => T): History<T> {
	const [timeline, setTimeline] = useState<Timeline<T>>(() => ({
		future: [],
		past: [],
		present: initial(),
	}));
	/** The value a running gesture started from. */
	const gesture = useRef<{ start: T } | null>(null);

	const set = useCallback<History<T>["set"]>((next, options) => {
		gesture.current = null;
		setTimeline((current) => {
			const value =
				typeof next === "function"
					? (next as (value: T) => T)(current.present)
					: next;
			if (options?.reset) {
				return { future: [], past: [], present: value };
			}
			if (Object.is(value, current.present)) {
				return current;
			}
			return {
				future: [],
				past: [...current.past, current.present].slice(-MAX_STEPS),
				present: value,
			};
		});
	}, []);

	const preview = useCallback((next: T) => {
		setTimeline((current) => {
			gesture.current ??= { start: current.present };
			return { ...current, present: next };
		});
	}, []);

	const commit = useCallback(() => {
		const started = gesture.current;
		gesture.current = null;
		if (!started) {
			return;
		}
		setTimeline((current) =>
			Object.is(started.start, current.present)
				? current
				: {
						future: [],
						past: [...current.past, started.start].slice(-MAX_STEPS),
						present: current.present,
					}
		);
	}, []);

	const undo = useCallback(() => {
		gesture.current = null;
		setTimeline((current) => {
			const previous = current.past.at(-1);
			if (previous === undefined) {
				return current;
			}
			return {
				future: [current.present, ...current.future],
				past: current.past.slice(0, -1),
				present: previous,
			};
		});
	}, []);

	const redo = useCallback(() => {
		gesture.current = null;
		setTimeline((current) => {
			const [next, ...rest] = current.future;
			if (next === undefined) {
				return current;
			}
			return {
				future: rest,
				past: [...current.past, current.present],
				present: next,
			};
		});
	}, []);

	return {
		canRedo: timeline.future.length > 0,
		canUndo: timeline.past.length > 0,
		commit,
		preview,
		redo,
		set,
		undo,
		value: timeline.present,
	};
}
