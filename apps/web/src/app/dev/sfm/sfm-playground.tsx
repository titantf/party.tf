"use client";

// Easy SFM's engine on a dev page: two mercs, one taunt, a camera path, the
// light moods and both looks, a clock to play and scrub, and the exports.

import {
	type ClipInfo,
	LIGHT_IDS,
	LIGHTS,
	type LightId,
	LOOK_IDS,
	LOOKS,
	type LookId,
	type SfmStage,
} from "@party.tf/stage";
import {
	type ChangeEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";

import { ChoiceGroup, label } from "@/components/stage/choice-group";
import { SfmStageView } from "@/components/stage/sfm-stage-view";

import { DEV_MERCS, type DevMercId, devScene, startingClip } from "./dev-scene";
import { SfmExports } from "./sfm-exports";

type Clips = Record<DevMercId, string>;

const lightName = (id: LightId) => LIGHTS[id].name;
const lookName = (id: LookId) => LOOKS[id].name;

export function SfmPlayground() {
	const [stage, setStage] = useState<SfmStage | null>(null);
	const [lists, setLists] = useState<Record<DevMercId, ClipInfo[]> | null>(
		null
	);
	const [clips, setClips] = useState<Clips | null>(null);
	const [light, setLight] = useState<LightId>("noon");
	const [look, setLook] = useState<LookId>("team");
	const [problems, setProblems] = useState<string[]>([]);
	const [time, setTime] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [duration, setDuration] = useState(0);
	// The light and look picked, for a scene loaded again after a clip change.
	const picked = useRef<{ light: LightId; look: LookId }>({ light, look });

	// What each merc can play, and the taunt he starts on.
	useEffect(() => {
		if (!stage) {
			return;
		}
		let live = true;
		Promise.all(DEV_MERCS.map((merc) => stage.clips(merc.cls))).then(
			([heavy = [], soldier = []]) => {
				if (live) {
					setLists({ heavy, soldier });
					setClips({
						heavy: startingClip(heavy),
						soldier: startingClip(soldier),
					});
				}
			}
		);
		return () => {
			live = false;
		};
	}, [stage]);

	// The scene again whenever a clip changes; light and look change live.
	useEffect(() => {
		if (!(stage && clips)) {
			return;
		}
		let live = true;
		stage
			.load(devScene(clips, picked.current.light, picked.current.look))
			.then((result) => {
				if (live) {
					setProblems(result.problems);
					setDuration(stage.scene?.duration ?? 0);
					stage.play();
					setPlaying(true);
				}
			})
			.catch((error: unknown) => {
				if (live) {
					setProblems([error instanceof Error ? error.message : String(error)]);
				}
			});
		return () => {
			live = false;
		};
	}, [stage, clips]);

	const pickLight = useCallback(
		(id: LightId) => {
			setLight(id);
			picked.current.light = id;
			stage?.setLight(id);
		},
		[stage]
	);
	const pickLook = useCallback(
		(id: LookId) => {
			setLook(id);
			picked.current.look = id;
			stage?.setLook(id);
		},
		[stage]
	);
	const pickClip = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
		const merc = DEV_MERCS.find((entry) => entry.id === event.target.name);
		const { value } = event.target;
		if (merc) {
			setClips((before) => (before ? { ...before, [merc.id]: value } : before));
		}
	}, []);
	const toggle = useCallback(() => {
		if (!stage) {
			return;
		}
		if (stage.playing) {
			stage.pause();
		} else {
			stage.play();
		}
		setPlaying(stage.playing);
	}, [stage]);
	const scrub = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			stage?.pause();
			setPlaying(false);
			stage?.seek(Number(event.target.value));
		},
		[stage]
	);

	return (
		<main className="mx-auto grid w-full max-w-6xl gap-4 p-4 md:grid-cols-[1fr_18rem]">
			<div className="grid gap-2">
				<div className="aspect-video w-full overflow-hidden rounded-lg border">
					<SfmStageView
						className="block h-full w-full"
						label="Two mercs taunting"
						onStage={setStage}
						onTime={setTime}
					/>
				</div>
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
			</div>
			<aside className="grid content-start gap-4 text-sm">
				<h1 className="font-medium text-lg">Easy SFM</h1>
				{DEV_MERCS.map((merc) => (
					<label className="grid gap-1" key={merc.id}>
						<span className="text-muted-foreground">
							{label(merc.cls)} plays
						</span>
						<select
							className="rounded border bg-background px-2 py-1"
							disabled={!(lists && clips)}
							name={merc.id}
							onChange={pickClip}
							value={clips?.[merc.id] ?? ""}
						>
							{(lists?.[merc.id] ?? []).map((clip) => (
								<option key={clip.name} value={clip.name}>
									{clip.title} ({clip.category})
								</option>
							))}
						</select>
					</label>
				))}
				<ChoiceGroup
					choices={LIGHT_IDS}
					legend="Light"
					name={lightName}
					onPick={pickLight}
					picked={light}
				/>
				<ChoiceGroup
					choices={LOOK_IDS}
					legend="Look"
					name={lookName}
					onPick={pickLook}
					picked={look}
				/>
				<SfmExports stage={stage} />
				{problems.length > 0 ? (
					<ul className="list-inside list-disc text-amber-600" id="problems">
						{problems.map((problem) => (
							<li key={problem}>{problem}</li>
						))}
					</ul>
				) : null}
			</aside>
		</main>
	);
}
