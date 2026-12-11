"use client";

// Play, pause and a scrubber for the film on the stage. It keeps the clock's
// second itself, so the rest of the screen does not redraw on every frame.

import type { SfmStage } from "@party.tf/stage";
import { type RefObject, useEffect, useState } from "react";

import { Glyph } from "./parts";

export type TimeListener = (seconds: number) => void;

export function SfmTransport({
	listener,
	seconds,
	stage,
}: {
	/** Where the stage's clock is passed on from. */
	listener: RefObject<TimeListener | null>;
	/** How long the film runs. */
	seconds: number;
	stage: SfmStage | null;
}) {
	const [time, setTime] = useState(0);
	const [playing, setPlaying] = useState(true);

	useEffect(() => {
		listener.current = setTime;
		return () => {
			listener.current = null;
		};
	}, [listener]);

	function toggle() {
		if (!stage) {
			return;
		}
		if (playing) {
			stage.pause();
		} else {
			stage.play();
		}
		setPlaying(!playing);
	}

	return (
		<div className="pt-transport">
			<button
				aria-label={playing ? "Pause" : "Play"}
				className="pt-btn pt-btn--sm"
				disabled={!stage}
				onClick={toggle}
				type="button"
			>
				<Glyph name={playing ? "pause" : "play"} />
			</button>
			<input
				aria-label="Film position"
				disabled={!stage}
				max={seconds}
				min={0}
				onChange={(event) => stage?.seek(Number(event.target.value))}
				step={0.01}
				type="range"
				value={Math.min(time, seconds)}
			/>
			<output>
				{time.toFixed(1)} of {seconds.toFixed(1)} s
			</output>
		</div>
	);
}
