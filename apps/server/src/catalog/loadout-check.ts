// Loadout rules that need the item catalog: the item exists for the class,
// sits in its own slot, and its style and unusual effect are real. The
// structural rules (one item per slot, three cosmetics) are in the contract.

import type { Issue } from "@party.tf/api-client/contracts/common";
import type { Loadout } from "@party.tf/api-client/contracts/loadout";

import type { ItemCatalog } from "./item-catalog";

type LoadoutPayload = Loadout["Payload"];
type LoadoutItem = LoadoutPayload["items"][number];

async function checkItem(
	catalog: ItemCatalog,
	payload: LoadoutPayload,
	item: LoadoutItem,
	index: number
): Promise<Issue[]> {
	const at = (field: string) => `items.${index}.${field}`;
	const entry = await catalog.item(payload.class, item.defindex);
	if (!entry) {
		return [
			{
				message: `Item ${item.defindex} is not in the ${payload.class} catalog`,
				path: at("defindex"),
			},
		];
	}
	const issues: Issue[] = [];
	if (entry.slot !== item.slot) {
		issues.push({
			message: `This item goes in the ${entry.slot} slot`,
			path: at("slot"),
		});
	}
	if (item.style !== undefined && !entry.styles.has(item.style)) {
		issues.push({
			message: `This item has no style ${item.style}`,
			path: at("style"),
		});
	}
	if (item.unusual !== undefined && !(await catalog.hasEffect(item.unusual))) {
		issues.push({
			message: `There is no unusual effect ${item.unusual}`,
			path: at("unusual"),
		});
	}
	return issues;
}

/** Every catalog problem in the loadout, with paths relative to the payload. */
export async function checkLoadoutAgainstCatalog(
	catalog: ItemCatalog,
	payload: LoadoutPayload
): Promise<Issue[]> {
	const perItem = await Promise.all(
		payload.items.map((item, index) => checkItem(catalog, payload, item, index))
	);
	return perItem.flat();
}
