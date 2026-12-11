// What a player has equipped, by Steam id or by profile: the backpack read
// from Steam, kept for five minutes per Steam id, and custom profile names
// resolved to Steam ids (kept as long). Concurrent reads of one backpack share
// one Steam call.

import {
	type Equipped,
	fromPlayerItems,
	PLAYER_ITEMS_STATUS,
	PlayerItemsError,
	parseProfile,
} from "@party.tf/tf-equipped";

import { createTtlCache } from "../lib/ttl-cache";
import { EquippedProblem } from "./errors";
import type { SteamWebApi } from "./steam-web-api";

const CACHE_TTL_MS = 5 * 60_000;
/** An answer is a few KB, so a full cache stays near 10 MB. */
const CACHE_MAX_ENTRIES = 2000;

export interface EquippedServiceOptions {
	cacheMaxEntries?: number;
	cacheTtlMs?: number;
	now?: () => Date;
	steam: SteamWebApi;
}

export interface ReadOptions {
	/** Read the backpack from Steam even when a cached answer is fresh. */
	refresh?: boolean;
}

export interface EquippedService {
	forProfile: (profile: string, options?: ReadOptions) => Promise<Equipped>;
	forSteamId: (steamId: string, options?: ReadOptions) => Promise<Equipped>;
}

/** The route error for a GetPlayerItems status other than OK or private. */
function playerItemsProblem(error: PlayerItemsError): EquippedProblem {
	switch (error.status) {
		case PLAYER_ITEMS_STATUS.invalidSteamId:
			return new EquippedProblem(
				400,
				"invalid_request",
				"Steam says this is not a valid Steam id"
			);
		case PLAYER_ITEMS_STATUS.unknownSteamId:
			return new EquippedProblem(
				404,
				"unknown_profile",
				"No Steam account has this id"
			);
		case null:
			return new EquippedProblem(
				502,
				"steam_unavailable",
				"Steam sent a backpack answer that could not be read"
			);
		default:
			return new EquippedProblem(
				502,
				"steam_unavailable",
				`Steam could not read the backpack (status ${error.status})`
			);
	}
}

export function createEquippedService({
	cacheMaxEntries = CACHE_MAX_ENTRIES,
	cacheTtlMs = CACHE_TTL_MS,
	now = () => new Date(),
	steam,
}: EquippedServiceOptions): EquippedService {
	const cacheOptions = {
		maxEntries: cacheMaxEntries,
		now: () => now().getTime(),
		ttlMs: cacheTtlMs,
	};
	const backpacks = createTtlCache<Equipped>(cacheOptions);
	const vanityNames = createTtlCache<string>(cacheOptions);

	async function readBackpack(steamId: string): Promise<Equipped> {
		const json = await steam.playerItems(steamId);
		try {
			return fromPlayerItems(json, { fetchedAt: now(), steamId });
		} catch (error) {
			throw error instanceof PlayerItemsError
				? playerItemsProblem(error)
				: error;
		}
	}

	function forSteamId(
		steamId: string,
		{ refresh = false }: ReadOptions = {}
	): Promise<Equipped> {
		return backpacks.load(steamId, () => readBackpack(steamId), {
			fresh: refresh,
		});
	}

	async function forProfile(
		profile: string,
		options: ReadOptions = {}
	): Promise<Equipped> {
		const ref = parseProfile(profile);
		if (!ref) {
			throw new EquippedProblem(
				400,
				"invalid_request",
				"Give a steamcommunity.com profile link, a SteamID64 or a profile name"
			);
		}
		// Profile names are not case sensitive on Steam.
		const steamId =
			ref.kind === "steam-id"
				? ref.steamId
				: await vanityNames.load(ref.vanity.toLowerCase(), () =>
						steam.resolveVanity(ref.vanity)
					);
		return forSteamId(steamId, options);
	}

	return { forProfile, forSteamId };
}
