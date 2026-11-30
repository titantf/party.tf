"use client";

// The one button of Easy SFM: writes the film on the stage out as a poster,
// a GIF or a video clip, in the browser, and hands it over as a download.

import type { SfmStage } from "@party.tf/stage";
import { useEffect, useState } from "react";

import { Glyph } from "./parts";

const OUTPUTS = [
	{
		file: "png",
		height: 1080,
		id: "poster",
		name: "Poster",
		note: "the frame on screen, 1920 by 1080",
		width: 1920,
	},
	{
		file: "gif",
		height: 270,
		id: "gif",
		name: "GIF loop",
		note: "the whole film, 480 by 270",
		width: 480,
	},
	{
		file: "webm",
		height: 720,
		id: "clip",
		name: "Video clip",
		note: "the whole film, 1280 by 720",
		width: 1280,
	},
] as const;

type Output = (typeof OUTPUTS)[number];

interface Written {
	bytes: number;
	name: string;
	url: string;
}

const KB = 1024;

function write(
	stage: SfmStage,
	output: Output,
	onProgress: (done: number) => void
): Promise<Blob> {
	const { height, width } = output;
	if (output.id === "poster") {
		return stage.still(width, height);
	}
	if (output.id === "gif") {
		return stage.gif({ height, onProgress, width });
	}
	return stage.video({ height, onProgress, width });
}

export function SfmRender({
	name,
	stage,
}: {
	/** The file's name, without its extension. */
	name: string;
	stage: SfmStage | null;
}) {
	const [output, setOutput] = useState<Output>(OUTPUTS[0]);
	const [progress, setProgress] = useState<number | null>(null);
	const [written, setWritten] = useState<Written | null>(null);
	const [problem, setProblem] = useState("");

	// The file's blob URL is freed when a new file replaces it or the page goes.
	useEffect(
		() => () => {
			if (written) {
				URL.revokeObjectURL(written.url);
			}
		},
		[written]
	);

	async function render() {
		if (!stage || progress !== null) {
			return;
		}
		setProgress(0);
		setProblem("");
		const wasPlaying = stage.playing;
		stage.pause();
		try {
			const blob = await write(stage, output, setProgress);
			setWritten({
				bytes: blob.size,
				name: `${name}.${output.file}`,
				url: URL.createObjectURL(blob),
			});
		} catch {
			setProblem(
				"The render did not finish. Try the poster, or a newer browser for video."
			);
		} finally {
			setProgress(null);
			if (wasPlaying) {
				stage.play();
			}
		}
	}

	return (
		<div className="pt-sfm__out">
			<div className="pt-picks">
				{OUTPUTS.map((entry) => (
					<button
						aria-pressed={entry.id === output.id}
						className={entry.id === output.id ? "is-on" : ""}
						key={entry.id}
						onClick={() => setOutput(entry)}
						type="button"
					>
						{entry.name}
					</button>
				))}
			</div>
			<button
				className="pt-btn pt-btn--tool pt-btn--xl"
				disabled={!stage || progress !== null}
				onClick={render}
				type="button"
			>
				{progress === null
					? "Render"
					: `Rendering ${Math.round(progress * 100)}%`}
				<small>
					{output.name}, {output.note}
				</small>
			</button>
			{written ? (
				<a
					className="pt-btn pt-btn--row"
					data-bytes={written.bytes}
					download={written.name}
					href={written.url}
				>
					<Glyph name="arrow" />
					Save {written.name}, {Math.max(1, Math.round(written.bytes / KB))} KB
				</a>
			) : null}
			{problem ? (
				<p className="pt-sfm__problem" role="alert">
					{problem}
				</p>
			) : null}
		</div>
	);
}
