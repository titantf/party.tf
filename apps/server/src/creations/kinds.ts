// The three creation kinds the API serves: loadouts, saved HUDs and saved SFM
// scenes. Each is its shared contract plus where its browse filters look and,
// for loadouts, the item catalog check.

import { hudContract } from "@party.tf/api-client/contracts/hud";
import { loadoutContract } from "@party.tf/api-client/contracts/loadout";
import { sceneContract } from "@party.tf/api-client/contracts/scene";

import type { ItemCatalog } from "../catalog/item-catalog";
import { checkLoadoutAgainstCatalog } from "../catalog/loadout-check";
import type { CreationKindConfig } from "./kind";

export function loadoutKind(
	catalog: ItemCatalog
): CreationKindConfig<typeof loadoutContract> {
	return {
		check: (payload) => checkLoadoutAgainstCatalog(catalog, payload),
		contract: loadoutContract,
		filterPaths: { class: "payload.class" },
	};
}

export const hudKind: CreationKindConfig<typeof hudContract> = {
	contract: hudContract,
	// A HUD matches a tag when its tag list contains it.
	filterPaths: { tag: "payload.tags" },
};

export const sceneKind: CreationKindConfig<typeof sceneContract> = {
	contract: sceneContract,
	filterPaths: { class: "payload.class" },
};
