// @party.tf/stage: TF2 class models wearing real TF2 items, drawn with
// three.js. Importing this module does not load three.js: the stage imports
// it on demand (kit.ts), so it stays out of a page's main bundle.
// biome-ignore-all lint/performance/noBarrelFile: the package's one public entry (package.json "exports"), so pages import the stage's API from "@party.tf/stage" and never its internal files

// The class list and the item pick are the Steam reader's, one shape for both.
export {
	type ItemPick,
	TF_CLASSES,
	type TfClass,
} from "@party.tf/tf-equipped";
export {
	assetBase,
	catalogUrl,
	classModelUrl,
	clipIndexUrl,
	clipsUrl,
	DEFAULT_ASSET_BASE,
	iconUrl,
	itemModelUrl,
	skinIndexUrl,
	skinTextureUrl,
	stanceUrl,
} from "./assets";
export { coverFit } from "./backdrop";
export {
	CAMERA_PRESETS,
	type CameraPreset,
	presetShot,
	type Shot,
	shotAt,
	type Vec3,
} from "./camera";
export {
	type CatalogEntry,
	type ClassCatalog,
	catalogItem,
	entryFor,
	fetchCatalog,
	type Outfit,
	outfitFor,
} from "./catalog";
export {
	CLASS_HEIGHTS,
	CLASS_YAW,
	HELD_ORDER,
	type HeldSlot,
	isTfClass,
	STAGE_YAW,
} from "./classes";
export {
	CLIP_CATEGORIES,
	type ClipCategory,
	type ClipInfo,
} from "./clips";
export type { StageItem } from "./dress";
export { type VideoMethod, videoMethods } from "./export";
export { VIEW_IDS, type ViewId } from "./free-view";
export { hasWebGL, loadStageKit, type StageKit } from "./kit";
export {
	isLightId,
	LIGHT_IDS,
	LIGHTS,
	type LightId,
	type LightPreset,
	type MapLight,
} from "./lighting";
export { isLookId, LOOK_IDS, LOOKS, type LookId } from "./look";
export {
	fetchMaps,
	findSpot,
	MAPS_INDEX_VERSION,
	type MapInfo,
	type MapSpot,
	type MapsIndex,
	mapFileUrl,
	mapInfoSchema,
	mapSpotSchema,
	mapsIndexSchema,
	mapsIndexUrl,
	mapUrl,
} from "./maps";
export type { MercPose } from "./merc-build";
export {
	createMercStage,
	type MercSpec,
	type MercStage,
	type MercStageOptions,
} from "./merc-stage";
export {
	addMerc,
	frontMarks,
	MARK_SPACING,
	type NewMerc,
	nextMercId,
	normalizeFacing,
	placeMerc,
	removeMerc,
	setCameraPath,
	setMap,
	setMercClass,
	setMercClip,
	setMercHeld,
	setMercLoadout,
	setMercPose,
	setMercTeam,
} from "./scene-edit";
export {
	createSceneEditor,
	type SceneEditor,
	type SceneEditorEvents,
	TURN_STEP,
} from "./scene-editor";
export {
	backgroundSchema,
	cameraKeySchema,
	hexColorSchema,
	isSameOriginPath,
	type LoadoutItem,
	loadoutItemSchema,
	MAX_SCENE_MERCS,
	MAX_SCENE_SECONDS,
	parseScene,
	SCENE_SCHEMA_VERSION,
	type SceneBackground,
	type SceneCameraKey,
	type SceneDoc,
	type SceneInput,
	type SceneMap,
	type SceneMerc,
	type SceneProp,
	STAGE_EXTENT,
	sceneMapSchema,
	sceneMercSchema,
	scenePropSchema,
	sceneSchema,
} from "./scene-schema";
export {
	createSfmStage,
	type MercPlace,
	type SceneClipOptions,
	type SceneLoad,
	type SfmStage,
	type SfmStageOptions,
} from "./sfm-stage";
export { isTeamId, TEAM_COLORS, TEAM_IDS, type TeamId } from "./team";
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
