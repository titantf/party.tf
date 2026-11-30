// @party.tf/stage: TF2 class models wearing real TF2 items, drawn with
// three.js. Importing this module does not load three.js: the stage imports
// it on demand (kit.ts), so it stays out of a page's main bundle.
// biome-ignore-all lint/performance/noBarrelFile: the package's one public entry (package.json "exports"), so pages import the stage's API from "@party.tf/stage" and never its internal files

export {
	assetBase,
	catalogUrl,
	classModelUrl,
	DEFAULT_ASSET_BASE,
	iconUrl,
	itemModelUrl,
	stanceUrl,
} from "./assets";
export {
	type CatalogEntry,
	type ClassCatalog,
	catalogItem,
	entryFor,
	fetchCatalog,
	type ItemPick,
	type Outfit,
	outfitFor,
} from "./catalog";
export {
	CLASS_HEIGHTS,
	CLASS_YAW,
	HELD_ORDER,
	isTfClass,
	STAGE_YAW,
	TF_CLASSES,
	type TfClass,
} from "./classes";
export type { StageItem } from "./dress";
export { hasWebGL, loadStageKit, type StageKit } from "./kit";
export type { MercPose } from "./merc-build";
export {
	createMercStage,
	type MercSpec,
	type MercStage,
	type MercStageOptions,
} from "./merc-stage";
export { startTicking } from "./ticker";
export {
	AVATAR_IN_BOX,
	createUnusual,
	UNUSUAL_BOX,
	type UnusualEffect,
} from "./unusual-effects";
export {
	UNUSUAL_BY_TF_ID,
	UNUSUAL_EFFECT_IDS,
	type UnusualEffectId,
	unusualId,
} from "./unusual-ids";
