// The reel: the film's shots as frames on a strip of 16mm. No timeline, no
// keyframes; a film is a few shots in a row, and the camera glides from one
// to the next.

import type { CameraPreset, TfClass } from "@party.tf/stage";

import { Glyph } from "./parts";
import { Pic } from "./pic";
import { MAX_REEL, type StageSet, shotName, shotStart } from "./sfm-scene";

export function SfmReel({
	at,
	cls,
	onAdd,
	onPick,
	onRemove,
	reel,
	seconds,
	set,
}: {
	/** The shot the screen shows. */
	at: number;
	/** Who is in the frame. */
	cls: TfClass;
	onAdd: () => void;
	onPick: (index: number) => void;
	onRemove: (index: number) => void;
	reel: readonly CameraPreset[];
	/** How long the film runs. */
	seconds: number;
	set: StageSet;
}) {
	const backdrop = `linear-gradient(${set.background.top}, ${set.background.bottom})`;
	return (
		<div className="pt-reel">
			<ol>
				{reel.map((shot, index) => (
					<li
						className={index === at ? "is-on" : ""}
						// A reel may hold the same shot twice, so its place is its key.
						// biome-ignore lint/suspicious/noArrayIndexKey: see above
						key={`${index} ${shot}`}
					>
						<button
							aria-pressed={index === at}
							className="pt-reel__shot"
							onClick={() => onPick(index)}
							type="button"
						>
							<i data-shot={shot} style={{ background: backdrop }}>
								<Pic alt="" kind="class" src={`/assets/tf2/class-${cls}.png`} />
							</i>
							<span>
								<b>{index + 1}</b>
								{shotName(shot)}
								<small>
									{shotStart(index, reel.length, seconds).toFixed(1)} s
								</small>
							</span>
						</button>
						{reel.length > 1 ? (
							<button
								aria-label={`Remove shot ${index + 1}`}
								className="pt-reel__cut"
								onClick={() => onRemove(index)}
								type="button"
							>
								<Glyph name="close" />
							</button>
						) : null}
					</li>
				))}
				{reel.length < MAX_REEL ? (
					<li className="pt-reel__add">
						<button onClick={onAdd} type="button">
							<Glyph name="plus" />
							Add a shot
						</button>
					</li>
				) : null}
			</ol>
		</div>
	);
}
