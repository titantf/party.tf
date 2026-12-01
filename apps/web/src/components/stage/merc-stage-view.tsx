"use client";

// The 3D merc in React: a canvas that @party.tf/stage draws a TF2 class on.
// The stage (and three.js with it) loads only once this is on screen. Until
// the merc is ready, or without WebGL, the canvas stays empty and the state
// says why.

import {
	createMercStage,
	hasWebGL,
	type MercSpec,
	type MercStage,
} from "@party.tf/stage";
import { useEffect, useRef, useState } from "react";

export type MercStageState = "loading" | "ready" | "failed";

export function MercStageView({
	className,
	label,
	spec,
}: {
	className?: string;
	/** What the merc is, for screen readers. */
	label: string;
	/** The merc to show; changing it swaps the merc once the new one is in. */
	spec: MercSpec;
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const stageRef = useRef<Promise<MercStage | null> | null>(null);
	const [state, setState] = useState<MercStageState>("loading");
	// The merc is swapped when what it is changes, not on every new object.
	const specKey = JSON.stringify(spec);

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
		const pending = createMercStage(canvas, {
			onState: (next) => live && setState(next),
		}).catch(() => {
			if (live) {
				setState("failed");
			}
			return null;
		});
		stageRef.current = pending;
		return () => {
			live = false;
			stageRef.current = null;
			pending.then((stage) => stage?.dispose());
		};
	}, []);

	useEffect(() => {
		const next = JSON.parse(specKey) as MercSpec;
		stageRef.current?.then((stage) => stage?.setMerc(next));
	}, [specKey]);

	return (
		<canvas
			aria-label={`${label}. Drag to turn, click to spin.`}
			className={className}
			data-state={state}
			ref={canvasRef}
			role="img"
		/>
	);
}
