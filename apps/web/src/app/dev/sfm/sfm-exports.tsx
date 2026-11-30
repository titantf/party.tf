"use client";

// Writing the scene out: a 1080p still, a 720p WebM clip, a small GIF. Each
// finished file is a download link that also says its size, for the dev
// check to read.

import type { SfmStage } from "@party.tf/stage";
import {
	type MouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";

type Kind = "png" | "webm" | "gif";

const EXPORTS: Readonly<
	Record<Kind, { height: number; name: string; width: number }>
> = {
	gif: { height: 270, name: "GIF, 480 by 270", width: 480 },
	png: { height: 1080, name: "Still, 1920 by 1080", width: 1920 },
	webm: { height: 720, name: "WebM, 1280 by 720", width: 1280 },
};

interface Written {
	bytes: number;
	url: string;
}

function write(
	stage: SfmStage,
	kind: Kind,
	onProgress: (done: number) => void
) {
	const { height, width } = EXPORTS[kind];
	if (kind === "png") {
		return stage.still(width, height);
	}
	if (kind === "gif") {
		return stage.gif({ height, onProgress, width });
	}
	return stage.video({ height, onProgress, width });
}

export function SfmExports({ stage }: { stage: SfmStage | null }) {
	const [busy, setBusy] = useState<Kind | null>(null);
	const [progress, setProgress] = useState(0);
	const [files, setFiles] = useState<Partial<Record<Kind, Written>>>({});
	const [error, setError] = useState("");

	// Every file's blob URL, freed when it is replaced or the page goes.
	const urls = useRef<Partial<Record<Kind, string>>>({});
	useEffect(
		() => () => {
			for (const url of Object.values(urls.current)) {
				URL.revokeObjectURL(url);
			}
		},
		[]
	);

	const start = useCallback(
		async (event: MouseEvent<HTMLButtonElement>) => {
			const kind = (Object.keys(EXPORTS) as Kind[]).find(
				(entry) => entry === event.currentTarget.dataset.export
			);
			if (!(stage && kind) || busy) {
				return;
			}
			setBusy(kind);
			setProgress(0);
			setError("");
			const wasPlaying = stage.playing;
			stage.pause();
			try {
				const blob = await write(stage, kind, setProgress);
				const url = URL.createObjectURL(blob);
				const old = urls.current[kind];
				if (old) {
					URL.revokeObjectURL(old);
				}
				urls.current[kind] = url;
				setFiles((before) => ({
					...before,
					[kind]: { bytes: blob.size, url },
				}));
			} catch (problem) {
				setError(problem instanceof Error ? problem.message : String(problem));
			} finally {
				setBusy(null);
				if (wasPlaying) {
					stage.play();
				}
			}
		},
		[busy, stage]
	);

	return (
		<section className="grid gap-2">
			<h2 className="text-muted-foreground">Export</h2>
			{(Object.keys(EXPORTS) as Kind[]).map((kind) => {
				const file = files[kind];
				return (
					<div className="flex items-center gap-2" key={kind}>
						<button
							className="rounded border px-2 py-1 disabled:opacity-50"
							data-export={kind}
							disabled={!stage || busy !== null}
							onClick={start}
							type="button"
						>
							{EXPORTS[kind].name}
						</button>
						{busy === kind ? <span>{Math.round(progress * 100)}%</span> : null}
						{file ? (
							<a
								className="underline"
								data-bytes={file.bytes}
								download={`party-sfm.${kind}`}
								href={file.url}
								id={`export-${kind}`}
							>
								{Math.round(file.bytes / 1024)} KB
							</a>
						) : null}
					</div>
				);
			})}
			{error ? (
				<p className="text-red-500" role="alert">
					{error}
				</p>
			) : null}
		</section>
	);
}
