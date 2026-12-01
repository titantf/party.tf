"use client";

// The scene's cast as a list, one row per merc (merc-row.tsx), and adding a
// merc of any class on either team, up to six.

import {
	MAX_SCENE_MERCS,
	TEAM_IDS,
	type TeamId,
	TF_CLASSES,
	type TfClass,
} from "@party.tf/stage";
import { type ChangeEvent, useCallback, useState } from "react";

import { label } from "@/components/stage/choice-group";
import type { SceneEditorState } from "@/components/stage/use-scene-editor";

import { MercRow, teamName } from "./merc-row";

export function CastList({ editor }: { editor: SceneEditorState }) {
	const [cls, setCls] = useState<TfClass>("scout");
	const [team, setTeam] = useState<TeamId>("red");
	const full = editor.scene.mercs.length >= MAX_SCENE_MERCS;
	const pickClass = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
		const wanted = TF_CLASSES.find((entry) => entry === event.target.value);
		if (wanted) {
			setCls(wanted);
		}
	}, []);
	const pickTeam = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
		const wanted = TEAM_IDS.find((entry) => entry === event.target.value);
		if (wanted) {
			setTeam(wanted);
		}
	}, []);
	const { add } = editor;
	const addMerc = useCallback(() => add(cls, team), [add, cls, team]);

	return (
		<section className="grid gap-2">
			<h2 className="text-muted-foreground">
				Cast ({editor.scene.mercs.length} of {MAX_SCENE_MERCS})
			</h2>
			<ul className="grid gap-2" id="cast">
				{editor.scene.mercs.map((merc) => (
					<MercRow editor={editor} key={merc.id} merc={merc} />
				))}
			</ul>
			<div className="flex gap-2">
				<select
					aria-label="Class to add"
					className="flex-1 rounded border bg-background px-2 py-1"
					id="add-class"
					onChange={pickClass}
					value={cls}
				>
					{TF_CLASSES.map((entry) => (
						<option key={entry} value={entry}>
							{label(entry)}
						</option>
					))}
				</select>
				<select
					aria-label="Team of the merc to add"
					className="rounded border bg-background px-2 py-1"
					id="add-team"
					onChange={pickTeam}
					value={team}
				>
					{TEAM_IDS.map((entry) => (
						<option key={entry} value={entry}>
							{teamName(entry)}
						</option>
					))}
				</select>
				<button
					className="rounded border px-2 py-1 disabled:opacity-50"
					disabled={full}
					id="add-merc"
					onClick={addMerc}
					type="button"
				>
					Add merc
				</button>
			</div>
		</section>
	);
}
