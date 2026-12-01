// What the trading routes need from outside: the item catalog, the Steam
// inventory import and a clock. The server builds them from the assets
// folder; tests pass their own.

import { type Catalog, loadCatalog } from "./catalog/catalog";
import {
	createInventoryService,
	type InventoryService,
} from "./inventory/inventory-service";
import { createSteamInventoryClient } from "./inventory/steam-client";

export interface TradingDeps {
	catalog: Catalog;
	inventory: InventoryService;
	now: () => Date;
}

/** The trading dependencies of the running server, on Steam's real endpoint. */
export async function createTradingDeps(
	assetsDir: string
): Promise<TradingDeps> {
	const catalog = await loadCatalog(assetsDir);
	return {
		catalog,
		inventory: createInventoryService({
			catalog,
			steam: createSteamInventoryClient(),
		}),
		now: () => new Date(),
	};
}
