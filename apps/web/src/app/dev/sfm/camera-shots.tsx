"use client";

// The scene's camera: the push-in (a wide, a three-quarter and a close-up
// over the scene) or one named shot held throughout. With a merc picked,
// the shot frames him; otherwise the whole cast.

import {
	CAMERA_PRESETS,
	type CameraPreset,
	type SceneDoc,
} from "@party.tf/stage";
import { useCallback } from "react";

import { ChoiceGroup } from "@/components/stage/choice-group";
import type { SceneEditorState } from "@/components/stage/use-scene-editor";

import { pushInPath } from "./dev-scene";

const PUSH_IN = "push-in";
const SHOT_IDS = [PUSH_IN, ...CAMERA_PRESETS] as const;
type ShotId = (typeof SHOT_IDS)[number];

/** The shot a path is: one preset held, or the push-in. */
function shotOf(scene: SceneDoc): ShotId {
	const [first, ...rest] = scene.camera.path;
	return rest.length === 0 && first?.preset ? first.preset : PUSH_IN;
}

function isPreset(shot: ShotId): shot is CameraPreset {
	return shot !== PUSH_IN;
}

export function CameraShots({ editor }: { editor: SceneEditorState }) {
	const { scene, selected, setCamera } = editor;
	const pick = useCallback(
		(shot: ShotId) => {
			const subject = selected ?? undefined;
			setCamera(
				isPreset(shot)
					? [{ preset: shot, subject, t: 0 }]
					: pushInPath(scene.duration, subject)
			);
		},
		[scene.duration, selected, setCamera]
	);
	return (
		<ChoiceGroup
			choices={SHOT_IDS}
			legend="Shot (frames the picked merc)"
			onPick={pick}
			picked={shotOf(scene)}
		/>
	);
}
