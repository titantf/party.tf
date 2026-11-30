// HUD builder data: the screens a HUD covers, the elements on each, fonts,
// ratios and colour states. Positions are percent of the screen, centre of
// the element. TF2 lays a HUD out on a 480 unit tall grid, so the inspector
// turns those percents into the xpos and ypos the .res files expect.

export type ScreenId = "game" | "scores" | "menu" | "classes";

export const SCREENS: readonly { id: ScreenId; name: string; set: string }[] = [
	{ id: "game", name: "In game", set: "2fort" },
	{ id: "scores", name: "Scoreboard", set: "badlands" },
	{ id: "classes", name: "Class select", set: "upward" },
	{ id: "menu", name: "Main menu", set: "mannworks" },
];

export type ElementKind =
	| "health"
	| "ammo"
	| "timer"
	| "killfeed"
	| "crosshair"
	| "damage"
	| "uber"
	| "chat"
	| "scoreboard"
	| "menu"
	| "logo"
	| "classes"
	| "loadout";

export interface HudElement {
	file: string;
	id: string;
	kind: ElementKind;
	name: string;
	x: number;
	y: number;
}

function el(
	id: string,
	kind: ElementKind,
	name: string,
	file: string,
	x: number,
	y: number
): HudElement {
	return { file, id, kind, name, x, y };
}

export const ELEMENTS: Readonly<Record<ScreenId, readonly HudElement[]>> = {
	classes: [
		el("classes", "classes", "Class row", "ClassSelection.res", 50, 22),
		el("loadout", "loadout", "Edit loadout", "ClassSelection.res", 50, 86),
	],
	game: [
		el("health", "health", "Health", "HudPlayerHealth.res", 30, 84),
		el("ammo", "ammo", "Ammo", "HudAmmoWeapons.res", 72, 84),
		el("timer", "timer", "Round timer", "HudObjectiveTimePanel.res", 50, 7),
		el("killfeed", "killfeed", "Kill feed", "HudDeathNotice.res", 84, 16),
		el("crosshair", "crosshair", "Crosshair", "HudLayout.res", 50, 50),
		el("damage", "damage", "Damage number", "HudDamageAccount.res", 56, 43),
		el("uber", "uber", "ÜberCharge", "HudMedicCharge.res", 62, 72),
		el("chat", "chat", "Chat", "BaseChat.res", 16, 62),
	],
	menu: [
		el("logo", "logo", "Logo", "MainMenuOverride.res", 20, 18),
		el("menu", "menu", "Menu buttons", "MainMenuOverride.res", 18, 58),
	],
	scores: [
		el("scoreboard", "scoreboard", "Scoreboard", "ScoreBoard.res", 50, 50),
	],
};

export interface HudFont {
	family: string;
	id: string;
	name: string;
}

/** Your own font goes in as a .ttf and joins this list. */
export const FONTS: readonly HudFont[] = [
	{ family: '"TF2 Build", sans-serif', id: "build", name: "TF2 Build" },
	{
		family: '"TF2 Secondary", sans-serif',
		id: "secondary",
		name: "TF2 Secondary",
	},
	{ family: "Verdana, sans-serif", id: "verdana", name: "Verdana" },
	{
		family: '"Arial Narrow", Arial, sans-serif',
		id: "narrow",
		name: "Arial Narrow",
	},
];

export const RATIOS: readonly { id: string; name: string; value: number }[] = [
	{ id: "16x9", name: "16:9", value: 16 / 9 },
	{ id: "16x10", name: "16:10", value: 16 / 10 },
	{ id: "4x3", name: "4:3", value: 4 / 3 },
];

export type HealthState = "normal" | "buffed" | "low";

export const HEALTH_STATES: readonly {
	id: HealthState;
	name: string;
	value: number;
}[] = [
	{ id: "normal", name: "Normal", value: 200 },
	{ id: "buffed", name: "Overheal", value: 300 },
	{ id: "low", name: "Low", value: 46 },
];

export interface Swatch {
	hex: string;
	name: string;
}

export const SWATCHES: readonly Swatch[] = [
	{ hex: "#ebe2ca", name: "Cream" },
	{ hex: "#ffffff", name: "White" },
	{ hex: "#f6d264", name: "Yellow" },
	{ hex: "#9cc65a", name: "Green" },
	{ hex: "#7aa5c0", name: "BLU" },
	{ hex: "#d95c50", name: "RED" },
];

export interface Toggle {
	id: string;
	name: string;
	on: boolean;
}

/** Switches HUD authors usually ship as a customisation folder. */
export const TOGGLES: readonly Toggle[] = [
	{ id: "hitmarker", name: "Hitmarker", on: true },
	{ id: "transparent", name: "See-through viewmodels", on: false },
	{ id: "minmode", name: "Minimal mode", on: false },
	{ id: "streamer", name: "Streamer mode", on: false },
];

/** The xpos and ypos a .res file wants for a centre point, on a 480 tall grid.
 * Elements near an edge anchor to it, so they stay put on any ratio. */
export function resPosition(
	x: number,
	y: number,
	ratio: number
): { xpos: string; ypos: string } {
	const height = 480;
	const width = Math.round(height * ratio);
	const px = Math.round((x / 100) * width);
	const py = Math.round((y / 100) * height);
	let xpos = `c${px - Math.round(width / 2)}`;
	if (x < 34) {
		xpos = String(px);
	} else if (x > 66) {
		xpos = `r${width - px}`;
	}
	const ypos = y > 66 ? `r${height - py}` : String(py);
	return { xpos, ypos };
}
