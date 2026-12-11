"use client";

// Play, pause and a scrubber for the scene's clock. The ids are what the
// dev checks (shots.ts) read and press.

import type { SfmStage } from "@party.tf/stage";
import { type ChangeEvent, useCallback } from "react";

export function SfmTransport({
	duration,
	onPlaying,
	playing,
	stage,
	time,
}: {
	duration: number;
	onPlaying: (playing: boolean) => void;
	playing: boolean;
	stage: SfmStage | null;
	time: number;
}) {
	const toggle = useCallback(() => {
		if (!stage) {
			return;
		}
		if (stage.playing) {
			stage.pause();
		} else {
			stage.play();
		}
		onPlaying(stage.playing);
	}, [stage, onPlaying]);
	const scrub = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			stage?.pause();
			onPlaying(false);
			stage?.seek(Number(event.target.value));
		},
		[stage, onPlaying]
	);

	return (
		<div className="flex items-center gap-2 text-sm">
			<button
				className="rounded border px-2 py-1"
				disabled={!stage}
				id="play"
				onClick={toggle}
				type="button"
			>
				{playing ? "Pause" : "Play"}
			</button>
			<input
				aria-label="Scene time"
				className="flex-1"
				id="scrub"
				max={duration}
				min={0}
				onChange={scrub}
				step={0.01}
				type="range"
				value={time}
			/>
			<output data-time={time.toFixed(2)} id="time">
				{time.toFixed(1)} / {duration.toFixed(1)} s
			</output>
		</div>
	);
}
