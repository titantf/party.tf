// Imports Steam backpacks into the board's item model and caches each import
// in MongoDB for a short time, so browsing a backpack and verifying listing
// items does not ask Steam on every request. When Steam is rate limiting or
// down, the last import (up to an hour old) is served and marked stale.

import type { Inventory, OwnedItem } from "@party.tf/api-client/trading/items";
import { InventorySnapshot } from "@party.tf/db/models/trading/inventory.model";

import type { Catalog } from "../catalog/catalog";
import { TradingError } from "../http";
import { mapSteamItem } from "./map-items";
import {
	descriptionKey,
	type SteamBackpack,
	type SteamInventoryClient,
} from "./steam-client";

/** An import younger than this is served without asking Steam. */
export const INVENTORY_TTL_MS = 5 * 60_000;
/** A forced refresh still reuses an import younger than this. */
export const MIN_REFRESH_MS = 60_000;
/** How long an import is kept as a fallback for when Steam cannot be asked. */
export const STALE_LIMIT_MS = 60 * 60_000;

export interface InventoryService {
	/** The trader's backpack, from the cache when it is fresh enough. */
	get: (steamId: string, options?: { refresh?: boolean }) => Promise<Inventory>;
	/**
	 * The trader's items with these asset ids. Throws item_unavailable naming
	 * the first id that is not in the backpack or cannot be traded.
	 */
	ownedItems: (
		steamId: string,
		assetIds: readonly string[]
	) => Promise<OwnedItem[]>;
}

interface Deps {
	catalog: Catalog;
	now?: () => number;
	steam: SteamInventoryClient;
}

function toInventory(
	snapshot: {
		fetchedAt: Date;
		items: OwnedItem[];
		steamId: string;
		totalAssets: number;
	},
	stale: boolean
): Inventory {
	return {
		fetchedAt: snapshot.fetchedAt.toISOString(),
		items: snapshot.items,
		stale,
		steamId: snapshot.steamId,
		totalAssets: snapshot.totalAssets,
	};
}

/** Steam failures where an older import is still worth showing. */
function isTransientSteamError(error: unknown): boolean {
	return (
		error instanceof TradingError &&
		(error.code === "steam_rate_limited" || error.code === "steam_unavailable")
	);
}

export function createInventoryService({
	catalog,
	now = Date.now,
	steam,
}: Deps): InventoryService {
	/** One Steam request per backpack at a time; concurrent callers share it. */
	const inFlight = new Map<string, Promise<Inventory>>();

	function mapBackpack(backpack: SteamBackpack): OwnedItem[] {
		const items: OwnedItem[] = [];
		for (const asset of backpack.assets) {
			const description = backpack.descriptions.get(
				descriptionKey(asset.classid, asset.instanceid)
			);
			const item = description && mapSteamItem(asset, description, catalog);
			if (item) {
				items.push(item);
			}
		}
		return items;
	}

	async function importBackpack(steamId: string): Promise<Inventory> {
		const backpack = await steam.fetchBackpack(steamId);
		const fetchedAt = new Date(now());
		const snapshot = {
			expiresAt: new Date(fetchedAt.getTime() + STALE_LIMIT_MS),
			fetchedAt,
			items: mapBackpack(backpack),
			steamId,
			totalAssets: backpack.assets.length,
		};
		await InventorySnapshot.updateOne({ steamId }, snapshot, { upsert: true });
		return toInventory(snapshot, false);
	}

	function sharedImport(steamId: string): Promise<Inventory> {
		let pending = inFlight.get(steamId);
		if (!pending) {
			pending = importBackpack(steamId).finally(() => inFlight.delete(steamId));
			inFlight.set(steamId, pending);
		}
		return pending;
	}

	async function get(
		steamId: string,
		{ refresh = false }: { refresh?: boolean } = {}
	): Promise<Inventory> {
		const cached = await InventorySnapshot.findOne({ steamId }).lean();
		const age = cached
			? now() - cached.fetchedAt.getTime()
			: Number.POSITIVE_INFINITY;
		const maxAge = refresh ? MIN_REFRESH_MS : INVENTORY_TTL_MS;
		if (cached && age < maxAge) {
			return toInventory(cached, false);
		}
		try {
			return await sharedImport(steamId);
		} catch (error) {
			if (cached && age < STALE_LIMIT_MS && isTransientSteamError(error)) {
				return toInventory(cached, true);
			}
			throw error;
		}
	}

	return {
		get,
		async ownedItems(steamId, assetIds) {
			const { items } = await get(steamId);
			const byAsset = new Map(items.map((item) => [item.assetId, item]));
			return assetIds.map((assetId) => {
				const item = byAsset.get(assetId);
				if (!item?.tradable) {
					throw new TradingError(
						item
							? `${item.name} (asset ${assetId}) cannot be traded right now`
							: `Asset ${assetId} is not in your Steam backpack`,
						{ code: "item_unavailable", status: 409 }
					);
				}
				return item;
			});
		},
	};
}
