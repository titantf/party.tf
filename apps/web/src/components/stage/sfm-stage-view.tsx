"use client";

// The Easy SFM stage in React: a canvas @party.tf/stage plays a scene on.
// The stage (and three.js with it) loads once this is on screen; the page
// gets it through `onStage` and drives the clock, the light and the exports.

import {
	createSfmStage,
	hasWebGL,
	type SfmStage,
	type SfmStageOptions,
} from "@party.tf/stage";
import { useEffect, useRef, useState } from "react";

export type SfmStageState = "loading" | "ready" | "failed";

export function SfmStageView({
	className,
	label,
	onStage,
	onState,
	onTime,
}: {
	className?: string;
	/** What the scene is, for screen readers. */
	label: string;
	/** The stage once it is up, and null once it is gone. */
	onStage: (stage: SfmStage | null) => void;
	/** The scene's loading state, with how much of its map is in. */
	onState?: SfmStageOptions["onState"];
	onTime?: SfmStageOptions["onTime"];
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [state, setState] = useState<SfmStageState>("loading");
	// The latest handlers, without recreating the stage when they change.
	const handlers = useRef({ onStage, onState, onTime });
	useEffect(() => {
		handlers.current = { onStage, onState, onTime };
	}, [onStage, onState, onTime]);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) {
			return;
		}
		if (!hasWebGL()) {
			setState("failed");
			return;
		}
		let live = true;
		const pending = createSfmStage(canvas, {
			onState: (next, progress) => {
				if (live) {
					setState(next);
					handlers.current.onState?.(next, progress);
				}
			},
			onTime: (seconds) => live && handlers.current.onTime?.(seconds),
		})
			.then((stage) => {
				if (live) {
					handlers.current.onStage(stage);
				}
				return stage;
			})
			.catch(() => {
				if (live) {
					setState("failed");
				}
				return null;
			});
		return () => {
			live = false;
			handlers.current.onStage(null);
			pending.then((stage) => stage?.dispose());
		};
	}, []);

	return (
		<canvas
			aria-label={label}
			className={className}
			data-state={state}
			ref={canvasRef}
			role="img"
		/>
	);
}
