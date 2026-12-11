"use client";

// One merc of the cast: pick him (the canvas rings him), make him another
// class, turn him, take him away, put him on a team, pick his clip or hold
// it as a pose, and dress him. Each control does what the canvas does with
// the pointer and keys, or what only a list can.

import {
	type HeldSlot,
	type LoadoutItem,
	type SceneMerc,
	TEAM_IDS,
	type TeamId,
	TF_CLASSES,
	TURN_STEP,
} from "@party.tf/stage";
import { type ChangeEvent, useCallback, useEffect } from "react";

import { ChoiceGroup, label } from "@/components/stage/choice-group";
import type { SceneEditorState } from "@/components/stage/use-scene-editor";

import { LoadoutPicker } from "./loadout-picker";
import { PoseControl } from "./pose-control";

export const teamName = (team: TeamId) => team.toUpperCase();

export function MercRow({
	editor,
	merc,
}: {
	editor: SceneEditorState;
	merc: SceneMerc;
}) {
	const {
		clips,
		needClips,
		remove,
		select,
		selected,
		setClass,
		setClip,
		setHeld,
		setLoadout,
		setPose,
		setTeam,
		turn,
	} = editor;
	const { id } = merc;
	const picked = selected === id;
	const options = clips[merc.cls] ?? [];
	const playing = options.find((clip) => clip.name === merc.clip);
	useEffect(() => needClips(merc.cls), [needClips, merc.cls]);

	const pickTeam = useCallback(
		(team: TeamId) => setTeam(id, team),
		[setTeam, id]
	);
	const pickClip = useCallback(
		(event: ChangeEvent<HTMLSelectElement>) => setClip(id, event.target.value),
		[setClip, id]
	);
	const pickClass = useCallback(
		(event: ChangeEvent<HTMLSelectElement>) => {
			const cls = TF_CLASSES.find((entry) => entry === event.target.value);
			if (cls) {
				setClass(id, cls);
			}
		},
		[setClass, id]
	);
	const pose = useCallback(
		(freezeAt: number | null) => setPose(id, freezeAt),
		[setPose, id]
	);
	const dress = useCallback(
		(loadout: readonly LoadoutItem[]) => setLoadout(id, loadout),
		[setLoadout, id]
	);
	const togglePick = useCallback(
		() => select(picked ? null : id),
		[select, picked, id]
	);
	const turnLeft = useCallback(() => turn(id, TURN_STEP), [turn, id]);
	const turnRight = useCallback(() => turn(id, -TURN_STEP), [turn, id]);
	const takeAway = useCallback(() => remove(id), [remove, id]);
	const hold = useCallback(
		(held: HeldSlot | null) => setHeld(id, held),
		[setHeld, id]
	);

	return (
		<li
			className="grid gap-2 rounded border p-2 data-[picked=true]:border-foreground"
			data-merc={id}
			data-picked={picked}
		>
			<div className="flex items-center gap-2">
				<button
					aria-pressed={picked}
					className="flex-1 rounded px-1 text-left font-medium aria-pressed:underline"
					onClick={togglePick}
					type="button"
				>
					{label(merc.cls)}{" "}
					<span className="text-muted-foreground">({id})</span>
				</button>
				<button
					aria-label={`Turn ${id} left`}
					className="rounded border px-2"
					onClick={turnLeft}
					type="button"
				>
					Q
				</button>
				<button
					aria-label={`Turn ${id} right`}
					className="rounded border px-2"
					onClick={turnRight}
					type="button"
				>
					E
				</button>
				<button
					aria-label={`Remove ${id}`}
					className="rounded border px-2 disabled:opacity-50"
					data-remove={id}
					disabled={editor.scene.mercs.length === 1}
					onClick={takeAway}
					type="button"
				>
					Remove
				</button>
			</div>
			<label className="grid grid-cols-[5rem_1fr] items-center gap-1">
				<span className="text-muted-foreground">Class</span>
				<select
					className="rounded border bg-background px-1 py-0.5"
					data-class={id}
					onChange={pickClass}
					value={merc.cls}
				>
					{TF_CLASSES.map((cls) => (
						<option key={cls} value={cls}>
							{label(cls)}
						</option>
					))}
				</select>
			</label>
			<ChoiceGroup
				choices={TEAM_IDS}
				legend="Team"
				name={teamName}
				onPick={pickTeam}
				picked={merc.team}
			/>
			<label className="grid grid-cols-[5rem_1fr] items-center gap-1">
				<span className="text-muted-foreground">Plays</span>
				<select
					className="min-w-0 rounded border bg-background px-1 py-0.5"
					disabled={options.length === 0}
					name={id}
					onChange={pickClip}
					value={merc.clip}
				>
					{options.length === 0 ? (
						<option value={merc.clip}>{merc.clip}</option>
					) : null}
					{options.map((clip) => (
						<option key={clip.name} value={clip.name}>
							{clip.title} ({clip.category})
						</option>
					))}
				</select>
			</label>
			<PoseControl
				freezeAt={merc.freezeAt}
				id={id}
				length={playing?.length ?? editor.scene.duration}
				onPose={pose}
			/>
			<LoadoutPicker merc={merc} onHeld={hold} onLoadout={dress} />
		</li>
	);
}
