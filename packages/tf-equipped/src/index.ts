// biome-ignore-all lint/performance/noBarrelFile: the package's one public entry (package.json "exports"), so server and clients import the contract from "@party.tf/tf-equipped" and never its internal files

export {
	type EquippedLookup,
	type EquippedState,
	equippedPath,
	equippedStateOf,
	type FetchEquippedOptions,
	fetchEquipped,
	isOwnLookup,
	type MissingReason,
	type SettledEquippedState,
} from "./client";
export {
	type ClassLoadout,
	CUSTOM_NAME_MAX,
	classLoadoutSchema,
	EQUIPPED_API_PATH,
	EQUIPPED_ERROR_CODES,
	type Equipped,
	type EquippedError,
	type EquippedErrorCode,
	equippedErrorSchema,
	equippedSchema,
	type TeamPaint,
	teamPaintSchema,
	type WornItem,
	wornItemSchema,
} from "./contract";
export {
	type FromPlayerItemsOptions,
	fromPlayerItems,
	PLAYER_ITEMS_STATUS,
	PlayerItemsError,
} from "./from-player-items";
export { headEffect, type ItemPick, toItemPicks } from "./item-picks";
export {
	COSMETIC_POSITIONS,
	LOADOUT_POSITION_BY_STEAM_SLOT,
	LOADOUT_POSITIONS,
	type LoadoutPosition,
	TF_CLASS_BY_STEAM_NUMBER,
	TF_CLASSES,
	TF_TEAMS,
	type TfClass,
	type TfTeam,
} from "./positions";
export {
	isSteamId64,
	PROFILE_INPUT_MAX,
	type ProfileRef,
	parseProfile,
	steamId64Schema,
} from "./steam-id";
