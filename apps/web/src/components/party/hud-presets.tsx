// The "HUDs" tab: the engine's presets (HUD_PRESETS), each with a live
// preview of its game screen. One click loads a preset into the builder,
// as one step of undo.

import { HUD_PRESETS, type HudLayout, type HudPreset } from "@party.tf/hud";

import type { HudCatalogue } from "./hud-api";
import { HudBoard } from "./hud-board";
import { screenPanels } from "./hud-frames";
import { ratioValue } from "./hud-look";
import { START_STATE } from "./hud-moment";

function PresetCard({
	catalogue,
	onLoad,
	preset,
}: {
	catalogue: HudCatalogue;
	onLoad: (layout: HudLayout) => void;
	preset: HudPreset;
}) {
	const screen = catalogue.screens.find((entry) => entry.id === "game");
	if (!screen) {
		return null;
	}
	const ratio = ratioValue(preset.layout.ratio);
	const elements = screenPanels(
		screen,
		catalogue.defaults,
		preset.layout,
		ratio
	);
	return (
		<button
			className="pt-hud-card pt-paper"
			data-preset={preset.id}
			onClick={() => onLoad(structuredClone(preset.layout))}
			type="button"
		>
			<span className="pt-hud-card__shot">
				<HudBoard
					ctx={{ layout: preset.layout, screen: "game", state: START_STATE }}
					elements={elements}
					ratio={ratio}
					screen={screen}
				/>
			</span>
			<h3>{preset.layout.name}</h3>
			<p>{preset.description}</p>
		</button>
	);
}

export function Presets({
	catalogue,
	onLoad,
}: {
	catalogue: HudCatalogue;
	onLoad: (layout: HudLayout) => void;
}) {
	return (
		<div className="pt-huds pt-scroll">
			{HUD_PRESETS.map((preset) => (
				<PresetCard
					catalogue={catalogue}
					key={preset.id}
					onLoad={onLoad}
					preset={preset}
				/>
			))}
		</div>
	);
}
