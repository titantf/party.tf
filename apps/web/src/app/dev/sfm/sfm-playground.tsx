"use client";

// Easy SFM's engine on a dev page, as a whole scene editor: the cast (add up
// to six, pick, class, team, clip or pose, loadout, turn, remove), the map
// and spot, drag and turn on the canvas, the camera shot or a free camera,
// the light moods and looks, a clock to play and scrub, and the exports. The
// scene's state is the shared useSceneEditor hook; this page only lays it
// out.

import {
	LIGHT_IDS,
	LIGHTS,
	type LightId,
	LOOK_IDS,
	LOOKS,
	type LookId,
	type SfmStage,
	VIEW_IDS,
	type ViewId,
} from "@party.tf/stage";
import { useCallback, useEffect, useRef, useState } from "react";

import { ChoiceGroup } from "@/components/stage/choice-group";
import {
	type SfmStageState,
	SfmStageView,
} from "@/components/stage/sfm-stage-view";
import { useSceneEditor } from "@/components/stage/use-scene-editor";

import { CameraShots } from "./camera-shots";
import { CastList } from "./cast-list";
import { DEV_MERCS, DEV_SCENE, startingClip } from "./dev-scene";
import { MapPicker } from "./map-picker";
import { SfmExports } from "./sfm-exports";
import { SfmTransport } from "./sfm-transport";

const lightName = (id: LightId) => LIGHTS[id].name;
const lookName = (id: LookId) => LOOKS[id].name;
const VIEW_NAMES: Readonly<Record<ViewId, string>> = {
	free: "Free camera",
	shot: "Shot",
};
const viewName = (id: ViewId) => VIEW_NAMES[id];

export function SfmPlayground() {
	const [stage, setStage] = useState<SfmStage | null>(null);
	const [time, setTime] = useState(0);
	const [playing, setPlaying] = useState(false);
	/** How much of a loading map is in, or null while none loads. */
	const [mapLoad, setMapLoad] = useState<number | null>(null);
	const onState = useCallback(
		(state: SfmStageState, progress?: number) =>
			setMapLoad(
				state === "loading" && progress !== undefined ? progress : null
			),
		[]
	);
	const editor = useSceneEditor(stage, DEV_SCENE);
	const { clips, scene, setClip } = editor;
	const started = useRef(false);
	const tauntPicked = useRef(new Set<string>());

	// The clock runs once the scene first shows.
	useEffect(() => {
		if (stage && !editor.loading && stage.scene && !started.current) {
			started.current = true;
			stage.play();
			setPlaying(true);
		}
	}, [stage, editor.loading]);

	// The opening mercs break into a taunt once their clips are known.
	useEffect(() => {
		for (const { cls, id } of DEV_MERCS) {
			const list = clips[cls];
			if (list && !tauntPicked.current.has(id)) {
				tauntPicked.current.add(id);
				if (scene.mercs.some((merc) => merc.id === id)) {
					setClip(id, startingClip(list));
				}
			}
		}
	}, [clips, scene.mercs, setClip]);

	return (
		<main className="mx-auto grid w-full max-w-6xl gap-4 p-4 md:grid-cols-[1fr_20rem]">
			<div className="grid content-start gap-2">
				<div className="aspect-video w-full overflow-hidden rounded-lg border">
					<SfmStageView
						className="block h-full w-full"
						label="Scene editor: drag a merc to move him, Shift-drag or Q and E to turn him"
						onStage={setStage}
						onState={onState}
						onTime={setTime}
					/>
				</div>
				{mapLoad === null ? null : (
					<p className="text-muted-foreground text-sm" id="map-loading">
						Loading the map: {Math.round(mapLoad * 100)}%
					</p>
				)}
				<SfmTransport
					duration={scene.duration}
					onPlaying={setPlaying}
					playing={playing}
					stage={stage}
					time={time}
				/>
				<p className="text-muted-foreground text-sm">
					Drag a merc over the floor. Shift-drag, the wheel or Q and E turn him;
					Delete takes him away; Escape puts him back mid-drag.
				</p>
				{editor.problems.length > 0 ? (
					<ul
						className="list-inside list-disc text-amber-600 text-sm"
						id="problems"
					>
						{editor.problems.map((problem) => (
							<li key={problem}>{problem}</li>
						))}
					</ul>
				) : null}
			</div>
			<aside className="grid content-start gap-4 text-sm">
				<h1 className="font-medium text-lg">Easy SFM</h1>
				<CastList editor={editor} />
				<MapPicker
					maps={editor.maps}
					onPick={editor.setMap}
					picked={scene.map}
				/>
				<ChoiceGroup
					choices={VIEW_IDS}
					legend="Camera"
					name={viewName}
					onPick={editor.setView}
					picked={editor.view}
				/>
				<CameraShots editor={editor} />
				<ChoiceGroup
					choices={LIGHT_IDS}
					legend="Light"
					name={lightName}
					onPick={editor.setLight}
					picked={scene.lighting}
				/>
				<ChoiceGroup
					choices={LOOK_IDS}
					legend="Look"
					name={lookName}
					onPick={editor.setLook}
					picked={scene.look}
				/>
				<SfmExports stage={stage} />
			</aside>
		</main>
	);
}
