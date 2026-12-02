// The whole HUD's look: fonts by role, the theme colours (each state colour
// lights the preview in its state while you pick it), the switches, and the
// layout itself: its name, a file to keep or share, and the resets.

import {
	type HudLayout,
	type ScreenId,
	THEME_COLOURS,
	type ThemeColour,
} from "@party.tf/hud";
import { useId, useState } from "react";

import { saveFile } from "./hud-api";
import { ColourField } from "./hud-colour-field";
import { CommitField, Group } from "./hud-fields";
import { FontRoles } from "./hud-font-roles";
import type { FontFiles } from "./hud-fonts";
import {
	DEFAULT_NAME,
	emptyLayout,
	resetScreen,
	setName,
	setThemeColour,
	setToggle,
} from "./hud-layout";
import { THEME_NAMES, TOGGLES } from "./hud-look";
import type { PreviewState } from "./hud-moment";
import type { Edit } from "./hud-state";
import { layoutFile, readLayout } from "./hud-stored";
import { Picks } from "./parts";

/** TanLight, the colour TF2 draws text and numbers in. */
const TAN_LIGHT = "rgb(235 226 202)";

/** The preview state each theme colour shows in. */
const LIGHTS: Readonly<Partial<Record<ThemeColour, Partial<PreviewState>>>> = {
	ammoLow: { ammo: "low" },
	healthBuffed: { health: "buffed" },
	healthLow: { health: "low" },
	uberCharged: { uber: "full" },
};

const COLOUR_PICKS = THEME_COLOURS.map((id) => ({ id, name: THEME_NAMES[id] }));

function ThemeColours({
	edit,
	layout,
	onState,
}: {
	edit: (change: Edit) => void;
	layout: HudLayout;
	onState: (state: Partial<PreviewState>) => void;
}) {
	const [key, setKey] = useState<ThemeColour>("numbers");
	function pick(next: ThemeColour) {
		setKey(next);
		const lights = LIGHTS[next];
		if (lights) {
			onState(lights);
		}
	}
	return (
		<Group title="Colours">
			<Picks
				at={key}
				label="Theme colour"
				onPick={pick}
				options={COLOUR_PICKS}
			/>
			<ColourField
				label={THEME_NAMES[key]}
				onChange={(hex) => edit((now) => setThemeColour(now, key, hex))}
				tf2={key === "text" || key === "numbers" ? TAN_LIGHT : undefined}
				value={layout.theme.colours[key]}
			/>
		</Group>
	);
}

function LayoutFile({
	edit,
	layout,
	onLoad,
	screen,
}: {
	edit: (change: Edit) => void;
	layout: HudLayout;
	onLoad: (layout: HudLayout) => void;
	screen: ScreenId;
}) {
	const inputId = useId();
	const [problem, setProblem] = useState<string | undefined>();

	async function open(file: File | undefined) {
		if (!file) {
			return;
		}
		const read = readLayout(await file.text());
		if (read.ok) {
			setProblem(undefined);
			onLoad(read.layout);
		} else {
			setProblem(read.error);
		}
	}

	return (
		<Group title="This HUD">
			<CommitField
				label="Name"
				onCommit={(text) => {
					if (text.length === 0 || text.length > 48) {
						return "Use 1 to 48 characters";
					}
					if (text.includes('"')) {
						return "Quotes cannot go in a HUD file";
					}
					edit((now) => setName(now, text));
				}}
				value={layout.name}
				wide
			/>
			<div className="pt-hb-actions">
				<button
					className="pt-btn pt-btn--sm"
					onClick={() => {
						const file = layoutFile(layout);
						saveFile(file.blob, file.name);
					}}
					type="button"
				>
					Save file
				</button>
				<label className="pt-btn pt-btn--sm" htmlFor={inputId}>
					Open file
					<input
						accept=".json,application/json"
						className="pt-hb-file"
						id={inputId}
						onChange={(event) => {
							open(event.target.files?.[0]);
							event.target.value = "";
						}}
						type="file"
					/>
				</label>
				<button
					className="pt-btn pt-btn--sm"
					onClick={() => edit((now) => resetScreen(now, screen))}
					type="button"
				>
					Reset screen
				</button>
				<button
					className="pt-btn pt-btn--sm"
					onClick={() => edit(() => emptyLayout(DEFAULT_NAME))}
					type="button"
				>
					Reset all
				</button>
			</div>
			{problem ? (
				<p className="pt-hb-problem" role="alert">
					{problem}
				</p>
			) : null}
		</Group>
	);
}

export function StylePanel({
	edit,
	files,
	layout,
	onLoad,
	onState,
	screen,
}: {
	edit: (change: Edit) => void;
	files: FontFiles;
	layout: HudLayout;
	onLoad: (layout: HudLayout) => void;
	onState: (state: Partial<PreviewState>) => void;
	screen: ScreenId;
}) {
	return (
		<>
			<FontRoles edit={edit} files={files} layout={layout} />
			<ThemeColours edit={edit} layout={layout} onState={onState} />
			<Group title="Switches">
				<div className="pt-hud__toggles">
					{TOGGLES.map((toggle) => (
						<label className="pt-switch" key={toggle.id}>
							<input
								checked={layout.toggles[toggle.id]}
								onChange={(event) =>
									edit((now) => setToggle(now, toggle.id, event.target.checked))
								}
								type="checkbox"
							/>
							<i />
							{toggle.name}
						</label>
					))}
				</div>
			</Group>
			<LayoutFile edit={edit} layout={layout} onLoad={onLoad} screen={screen} />
		</>
	);
}
