"use client";

// The call sheet: the four choices of Easy SFM. Set, cast, moment and look
// are all the film needs; the stage fills in the rest.

import {
	CLIP_CATEGORIES,
	type ClipCategory,
	type ClipInfo,
	LOOK_IDS,
	LOOKS,
	type LookId,
	type TfClass,
} from "@party.tf/stage";
import { useState } from "react";

import { CLASSES } from "./example-data";
import { Flag } from "./parts";
import { Pic } from "./pic";
import { clipLength, SETS, type StageSet } from "./sfm-scene";

const CATEGORY_NAMES: Readonly<Record<ClipCategory, string>> = {
	gesture: "Gestures",
	move: "Moves",
	partner: "Partner taunts",
	pose: "Poses",
	stance: "Stances",
	taunt: "Taunts",
};

function Moments({
	clip,
	clips,
	onClip,
}: {
	clip: ClipInfo | undefined;
	clips: readonly ClipInfo[];
	onClip: (name: string) => void;
}) {
	const [picked, setPicked] = useState<ClipCategory | null>(null);
	const categories = CLIP_CATEGORIES.filter((category) =>
		clips.some((entry) => entry.category === category)
	);
	// The open drawer: the one picked, else the one the playing clip is in.
	const open =
		categories.find((category) => category === picked) ??
		clip?.category ??
		categories[0];

	if (clips.length === 0) {
		return <p className="pt-sheet__wait">Reading the script.</p>;
	}
	return (
		<>
			{categories.length > 1 ? (
				<div className="pt-picks pt-sheet__drawers">
					{categories.map((category) => (
						<button
							aria-pressed={category === open}
							className={category === open ? "is-on" : ""}
							key={category}
							onClick={() => setPicked(category)}
							type="button"
						>
							{CATEGORY_NAMES[category]}
						</button>
					))}
				</div>
			) : null}
			<div className="pt-sheet__moments">
				{clips
					.filter((entry) => entry.category === open)
					.map((entry) => (
						<button
							aria-pressed={entry.name === clip?.name}
							className={entry.name === clip?.name ? "is-on" : ""}
							key={entry.name}
							onClick={() => onClip(entry.name)}
							type="button"
						>
							<small>
								{CATEGORY_NAMES[entry.category]} · {clipLength(entry)}
							</small>
							{entry.title}
						</button>
					))}
			</div>
		</>
	);
}

export function SfmSheet({
	clip,
	clips,
	cls,
	lockers,
	look,
	onClass,
	onClip,
	onLook,
	onSet,
	set,
	shots,
	wearing,
}: {
	clip: ClipInfo | undefined;
	/** Every clip the class can play. Empty while the stage reads them. */
	clips: readonly ClipInfo[];
	cls: TfClass;
	/** The Loadouts link that opens what the merc wears. */
	lockers: string;
	look: LookId;
	onClass: (cls: TfClass) => void;
	onClip: (name: string) => void;
	onLook: (look: LookId) => void;
	onSet: (id: string) => void;
	set: StageSet;
	shots: number;
	/** One line on what the merc wears. */
	wearing: string;
}) {
	return (
		<div className="pt-paper pt-scroll pt-sheet">
			<header>
				<b>Call sheet</b>
				<span>
					{shots} {shots === 1 ? "shot" : "shots"}
				</span>
			</header>

			<fieldset>
				<legend>
					<i>1</i>Set
				</legend>
				<div className="pt-sheet__sets">
					{SETS.map((entry) => (
						<button
							aria-pressed={entry.id === set.id}
							className={entry.id === set.id ? "is-on" : ""}
							key={entry.id}
							onClick={() => onSet(entry.id)}
							type="button"
						>
							<i
								style={{
									background: `linear-gradient(${entry.background.top}, ${entry.background.bottom})`,
								}}
							/>
							<span>{entry.name}</span>
						</button>
					))}
				</div>
			</fieldset>

			<fieldset>
				<legend>
					<i>2</i>Cast
				</legend>
				<div className="pt-sheet__cast">
					{CLASSES.map((entry) => (
						<button
							aria-label={entry.name}
							aria-pressed={entry.id === cls}
							className={entry.id === cls ? "is-on" : ""}
							key={entry.id}
							onClick={() => onClass(entry.id)}
							title={entry.name}
							type="button"
						>
							<Pic
								alt=""
								kind="class"
								src={`/assets/tf2/class-${entry.id}.png`}
							/>
						</button>
					))}
				</div>
				<a className="pt-sheet__wear" href={lockers}>
					<Flag team="red" />
					{wearing}
				</a>
			</fieldset>

			<fieldset>
				<legend>
					<i>3</i>Moment
				</legend>
				<Moments clip={clip} clips={clips} onClip={onClip} />
			</fieldset>

			<fieldset>
				<legend>
					<i>4</i>Look
				</legend>
				<div className="pt-sheet__looks">
					{LOOK_IDS.map((id) => (
						<button
							aria-pressed={id === look}
							className={id === look ? "is-on" : ""}
							key={id}
							onClick={() => onLook(id)}
							type="button"
						>
							{LOOKS[id].name}
							<small>{LOOKS[id].note}</small>
						</button>
					))}
				</div>
			</fieldset>
		</div>
	);
}
