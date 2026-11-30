"use client";

// Easy SFM: a call sheet with four choices, a stage that already looks right,
// and one button. Nobody keyframes anything. The film plays on the shared
// stage (@party.tf/stage): the real class model in real items, TF2's own
// clips, and the render written out in the browser.

import {
	type CameraPreset,
	type ClipInfo,
	LOOKS,
	type LookId,
	type SfmStage,
	type TfClass,
} from "@party.tf/stage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { SfmStageView } from "@/components/stage/sfm-stage-view";

import { CLASSES, CLIPS } from "./example-data";
import { starterKit } from "./loadout-kit";
import { type LoadoutLink, readLoadout, writeLoadout } from "./loadout-link";
import { Brief, Rule } from "./parts";
import { Pic } from "./pic";
import { SfmReel } from "./sfm-reel";
import { SfmRender } from "./sfm-render";
import {
	filmSeconds,
	nextShot,
	SETS,
	sheetScene,
	shotStart,
} from "./sfm-scene";
import { SfmSheet } from "./sfm-sheet";
import { SfmTransport, type TimeListener } from "./sfm-transport";
import { useCatalog } from "./use-catalog";

/** The clip a class opens on, when it has it. */
const OPENING_CLIP = "proud";

export function SfmView() {
	// The loadout "Film it" brought over from the lockers, if any.
	const [link, setLink] = useState<LoadoutLink | null>(null);
	const [cls, setCls] = useState<TfClass>("heavy");
	const [setId, setSetId] = useState("noon");
	const [clipName, setClipName] = useState(OPENING_CLIP);
	const [look, setLook] = useState<LookId>("team");
	const [reel, setReel] = useState<readonly CameraPreset[]>(["three-quarter"]);
	const [shot, setShot] = useState(0);
	const [stage, setStage] = useState<SfmStage | null>(null);
	const [script, setScript] = useState<{
		clips: ClipInfo[];
		cls: TfClass;
	} | null>(null);
	const [problem, setProblem] = useState("");
	const clock = useRef<TimeListener | null>(null);
	const started = useRef<boolean>(false);
	const catalog = useCatalog(cls);

	useEffect(() => {
		const brought = readLoadout(window.location.search);
		if (brought) {
			setLink(brought);
			setCls(brought.cls);
		}
	}, []);

	// The clips the class can play, as the stage lists them.
	useEffect(() => {
		if (!stage) {
			return;
		}
		let live = true;
		stage
			.clips(cls)
			.catch((): ClipInfo[] => [])
			.then((found) => {
				if (live) {
					setScript({ clips: found, cls });
				}
			});
		return () => {
			live = false;
		};
	}, [cls, stage]);

	const clips = script?.cls === cls ? script.clips : [];
	const clip =
		clips.find((entry) => entry.name === clipName) ??
		clips.find((entry) => entry.name === OPENING_CLIP) ??
		clips[0];
	const worn = link?.cls === cls ? link : null;
	const set = SETS.find((entry) => entry.id === setId) ?? SETS[0];
	const seconds = filmSeconds(clip, reel.length);
	const clsName = CLASSES.find((entry) => entry.id === cls)?.name ?? "";

	// The scene as text: it is loaded again when what it says changes, not
	// on every new object.
	const scene = useMemo(() => {
		if (!(catalog.catalog && clip)) {
			return "";
		}
		return JSON.stringify(
			sheetScene(
				{
					clip,
					cls,
					effect: worn?.effect ?? "",
					held: worn?.held ?? "primary",
					kit: worn?.kit ?? starterKit(catalog.catalog, cls),
					look,
					reel,
					set,
				},
				catalog.catalog
			)
		);
	}, [catalog.catalog, clip, cls, look, reel, set, worn]);

	useEffect(() => {
		if (!(stage && scene)) {
			return;
		}
		let live = true;
		stage
			.load(JSON.parse(scene))
			.then(({ problems }) => {
				if (!live) {
					return;
				}
				setProblem(problems.join(". "));
				if (!started.current) {
					started.current = true;
					stage.play();
				}
			})
			.catch(() => {
				if (live) {
					setProblem("This scene did not load. Change a choice to try again.");
				}
			});
		return () => {
			live = false;
		};
	}, [scene, stage]);

	const onTime = useCallback((second: number) => clock.current?.(second), []);

	function pickClass(next: TfClass) {
		setCls(next);
		setClipName(OPENING_CLIP);
	}

	function pickShot(index: number) {
		setShot(index);
		if (stage?.scene) {
			stage.seek(shotStart(index, reel.length, seconds));
		}
	}

	function removeShot(index: number) {
		setReel(reel.filter((_, place) => place !== index));
		setShot(0);
	}

	return (
		<>
			<Brief label="Rendered today" value="1,912">
				Four choices and one button. Pick a set, a cast, a moment and a look.
				The poses, taunts and lighting are built in, so the first frame already
				looks right and nobody has to animate by hand.
			</Brief>

			<section className="pt-sfm">
				<SfmSheet
					clip={clip}
					clips={clips}
					cls={cls}
					lockers={`/loadouts?${worn ? writeLoadout(worn) : `c=${cls}`}`}
					look={look}
					onClass={pickClass}
					onClip={setClipName}
					onLook={setLook}
					onSet={setSetId}
					set={set}
					shots={reel.length}
					wearing={
						worn
							? "Wearing the loadout from the lockers. Change it there."
							: "Wearing stock and the class hat. Dress it at the lockers."
					}
				/>

				<div className="pt-sfm__right">
					<div className="pt-screen">
						<SfmStageView
							label={`${clsName}, ${clip?.title ?? "idle"}, ${set.name}`}
							onStage={setStage}
							onTime={onTime}
						/>
						<p className="pt-screen__slate">
							{set.name} · {LOOKS[look].name} · {clip?.title ?? "Idle"}
						</p>
					</div>
					<SfmTransport listener={clock} seconds={seconds} stage={stage} />
					{problem ? (
						<p className="pt-sfm__problem" role="status">
							{problem}
						</p>
					) : null}

					<SfmReel
						at={Math.min(shot, reel.length - 1)}
						cls={cls}
						onAdd={() => setReel([...reel, nextShot(reel)])}
						onPick={pickShot}
						onRemove={removeShot}
						reel={reel}
						seconds={seconds}
						set={set}
					/>

					<SfmRender
						name={`party-tf-${cls}-${clip?.name ?? "idle"}`}
						stage={stage}
					/>
				</div>
			</section>

			<section>
				<Rule note="Example data">On the projector tonight</Rule>
				<div className="pt-clips">
					{CLIPS.map((entry) => (
						<a
							className="pt-clip"
							data-look={entry.look}
							href="/sfm"
							key={entry.title}
						>
							<span className="pt-clip__frame">
								<Pic alt="" kind="map" src={`/assets/maps/${entry.set}.webp`} />
								<Pic
									alt=""
									className="pt-clip__merc"
									kind="class"
									src={`/assets/tf2/class-${entry.classId}.png`}
								/>
								<em>{entry.length}</em>
							</span>
							<b>{entry.title}</b>
							<small>
								{LOOKS[entry.look].name} look, by {entry.by}
							</small>
						</a>
					))}
				</div>
				<p className="pt-clips__note pt-lede">
					Every clip keeps its call sheet. Open one and the four choices are
					already filled in, ready to change.
				</p>
			</section>
		</>
	);
}
