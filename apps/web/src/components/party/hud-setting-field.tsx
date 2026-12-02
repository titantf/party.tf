// One element setting the catalogue defines (SettingDef), edited by its
// type: a switch, a colour, a font, a number in its bounds or a short text.
// Each shows TF2's own value until the layout sets one.

import type { HudLayout, SettingDef, SettingValue } from "@party.tf/hud";

import { ColourField } from "./hud-colour-field";
import { CommitField, NumberField } from "./hud-fields";
import { FontField } from "./hud-font-field";
import type { BoardElement } from "./hud-frames";
import { setSetting } from "./hud-layout";
import { rgbaColour } from "./hud-scheme";
import {
	defaultSetting,
	ownSetting,
	settingBool,
	settingFace,
	settingFontStyle,
} from "./hud-setting-values";
import type { Edit } from "./hud-state";

export function SettingField({
	def,
	edit,
	element,
	layout,
}: {
	def: SettingDef;
	edit: (change: Edit) => void;
	element: BoardElement;
	layout: HudLayout;
}) {
	const { screen, element: id } = element.target;
	const write = (current: HudLayout, value: SettingValue | undefined) =>
		setSetting(current, screen, id, def.id, value);
	const set = (value: SettingValue | undefined) =>
		edit((current) => write(current, value));
	const own = ownSetting(element, def.id);
	const tf2 = defaultSetting(element, def.id);

	switch (def.type) {
		case "bool":
			return (
				<label className="pt-switch">
					<input
						checked={settingBool(element, def.id, false)}
						onChange={(event) => set(event.target.checked)}
						type="checkbox"
					/>
					<i />
					{def.name}
				</label>
			);
		case "colour":
			return (
				<ColourField
					label={def.name}
					onChange={set}
					tf2={rgbaColour(element.defaults?.settings[def.id]?.colour)}
					value={typeof own === "string" ? own : undefined}
				/>
			);
		case "font":
			return (
				<FontField
					edit={edit}
					face={settingFace(element, def.id)}
					label={def.name}
					layout={layout}
					value={settingFontStyle(element, def.id)}
					write={write}
				/>
			);
		case "int":
		case "number":
			return (
				<NumberField
					label={def.name}
					max={def.max}
					min={def.min}
					onChange={set}
					placeholder={tf2}
					step={def.type === "int" ? 1 : 0.01}
					value={typeof own === "number" ? own : undefined}
				/>
			);
		default:
			return (
				<CommitField
					label={def.name}
					onCommit={(text) => {
						if (text.includes('"')) {
							return "Quotes cannot go in a HUD file";
						}
						if (def.max !== undefined && text.length > def.max) {
							return `Use at most ${def.max} characters`;
						}
						if (def.min !== undefined && text.length < def.min) {
							return `Use at least ${def.min} characters`;
						}
						set(text === "" ? undefined : text);
					}}
					value={typeof own === "string" ? own : (tf2 ?? "")}
				/>
			);
	}
}
