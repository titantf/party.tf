"use client";

// A merc's clip as a pose: held still at one second of it, picked on a
// slider over the clip's length, or played (the box unticked).

import { type ChangeEvent, useCallback } from "react";

export function PoseControl({
	freezeAt,
	id,
	length,
	onPose,
}: {
	/** The second the clip is held at, or null while it plays. */
	freezeAt: number | null;
	id: string;
	/** The clip's length in seconds. */
	length: number;
	onPose: (freezeAt: number | null) => void;
}) {
	const hold = useCallback(
		(event: ChangeEvent<HTMLInputElement>) =>
			onPose(event.target.checked ? length / 2 : null),
		[onPose, length]
	);
	const move = useCallback(
		(event: ChangeEvent<HTMLInputElement>) =>
			onPose(Number(event.target.value)),
		[onPose]
	);
	return (
		<div className="grid grid-cols-[auto_1fr_3rem] items-center gap-2">
			<label className="flex items-center gap-1">
				<input
					checked={freezeAt !== null}
					data-pose={id}
					onChange={hold}
					type="checkbox"
				/>
				<span>Hold pose</span>
			</label>
			<input
				aria-label={`Pose second of ${id}`}
				disabled={freezeAt === null || length <= 0}
				max={length}
				min={0}
				onChange={move}
				step={0.01}
				type="range"
				value={freezeAt ?? 0}
			/>
			<output className="text-right tabular-nums">
				{freezeAt === null ? "plays" : `${freezeAt.toFixed(2)} s`}
			</output>
		</div>
	);
}
