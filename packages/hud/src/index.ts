// @party.tf/hud public entry, safe for the browser: the layout schema and its
// version (what the builder edits and the loadouts task saves), the screen
// and element catalogue, TF2's coordinate maths, fonts and presets. The
// compiler, the zip writer and the game file readers need Node and live in
// "@party.tf/hud/server".
// biome-ignore-all lint/performance/noBarrelFile: the package's browser safe public entry (package.json "exports" "."), so the builder imports from "@party.tf/hud" and never from internal files

export {
	findElement,
	findPart,
	findScreen,
	HUD_SCREENS,
	partFile,
} from "./catalogue";
export type {
	ElementDef,
	ElementKind,
	Paint,
	PanelDef,
	PanelRef,
	PartDef,
	ScreenDef,
	ScreenId,
	SettingDef,
	SettingType,
} from "./catalogue/types";
export { SCREEN_IDS } from "./catalogue/types";
export {
	AXIS_ALIGNS,
	type AxisAlign,
	type AxisPos,
	formatPos,
	fromAbsolute,
	GRID_HEIGHT,
	nearestAlign,
	type Placement,
	parsePos,
	percentCenter,
	placeAtPercent,
	resolvePos,
	resolveSize,
	type ScreenRect,
	screenWidth,
	toAbsolute,
	toScreenRect,
} from "./coords/coords";
export {
	BUILTIN_FONT_IDS,
	BUILTIN_FONTS,
	type BuiltinFontId,
	FONT_ROLES,
	type FontRole,
} from "./fonts/builtin";
export {
	FontFileError,
	type FontFormat,
	type FontInfo,
	readFontInfo,
} from "./fonts/sfnt";
export { HUD_PRESETS, type HudPreset } from "./presets/presets";
export { type HexColour, hexColourSchema, toVdfColour } from "./schema/colour";
export {
	type ElementStyle,
	elementStyleSchema,
	type FontSource,
	type FontStyle,
	fontSourceSchema,
	fontStyleSchema,
	HUD_LAYOUT_VERSION,
	type HudLayout,
	type HudLayoutInput,
	hudLayoutSchema,
	type PanelStyle,
	type PlacementChange,
	panelStyleSchema,
	placementSchema,
	RATIO_IDS,
	type SettingValue,
	THEME_COLOURS,
	type ThemeColour,
} from "./schema/layout";
export { STATE_PANELS, type StateColour } from "./schema/state-panels";
export {
	forcedBySwitch,
	hitmarkerEnabled,
	panelShown,
} from "./schema/visibility";
