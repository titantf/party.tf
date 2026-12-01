// Reads a public TF2 backpack from Steam's community inventory endpoint
// (no API key). Pages through large backpacks, refuses private ones, and
// backs off from every request for a while after Steam rate limits the board.

import { z } from "zod";

import { TradingError } from "../http";

const INVENTORY_URL = "https://steamcommunity.com/inventory";
const TF2_APP_ID = 440;
const TF2_CONTEXT_ID = 2;
/** The most assets Steam returns per page. */
const PAGE_SIZE = 2000;
/** A TF2 backpack holds at most 3000 items, so two pages; one spare. */
const MAX_PAGES = 3;
const REQUEST_TIMEOUT_MS = 10_000;
/** Back-off after a 429 that does not say how long to wait. */
const DEFAULT_BACKOFF_MS = 60_000;
const MAX_BACKOFF_MS = 10 * 60_000;

const steamAssetSchema = z.object({
	amount: z.string(),
	assetid: z.string(),
	classid: z.string(),
	instanceid: z.string(),
});
export type SteamAsset = z.infer<typeof steamAssetSchema>;

const steamDescriptionSchema = z.object({
	app_data: z
		.object({
			def_index: z.string().optional(),
			quality: z.string().optional(),
		})
		.optional(),
	classid: z.string(),
	descriptions: z.array(z.object({ value: z.string() })).optional(),
	icon_url: z.string().optional(),
	instanceid: z.string(),
	market_hash_name: z.string().optional(),
	name: z.string(),
	tags: z
		.array(
			z.object({
				category: z.string(),
				internal_name: z.string(),
			})
		)
		.optional(),
	tradable: z.number(),
});
export type SteamDescription = z.infer<typeof steamDescriptionSchema>;

const inventoryPageSchema = z.object({
	assets: z.array(steamAssetSchema).optional(),
	descriptions: z.array(steamDescriptionSchema).optional(),
	last_assetid: z.string().optional(),
	more_items: z.number().optional(),
	success: z.union([z.literal(1), z.literal(true)]),
	total_inventory_count: z.number().optional(),
});

export interface SteamBackpack {
	assets: SteamAsset[];
	/** Keyed by descriptionKey(classid, instanceid). */
	descriptions: Map<string, SteamDescription>;
}

export function descriptionKey(classid: string, instanceid: string): string {
	return `${classid}_${instanceid}`;
}

export type FetchLike = (
	input: string,
	init?: { headers?: Record<string, string>; signal?: AbortSignal }
) => Promise<Response>;

export interface SteamInventoryClient {
	fetchBackpack: (steamId: string) => Promise<SteamBackpack>;
}

function unavailable(message: string, cause?: unknown): TradingError {
	return new TradingError(message, {
		cause,
		code: "steam_unavailable",
		status: 502,
	});
}

function retryDelay(response: Response): number {
	const seconds = Number(response.headers.get("retry-after"));
	if (Number.isFinite(seconds) && seconds > 0) {
		return Math.min(seconds * 1000, MAX_BACKOFF_MS);
	}
	return DEFAULT_BACKOFF_MS;
}

export function createSteamInventoryClient(
	options: { fetch?: FetchLike; now?: () => number } = {}
): SteamInventoryClient {
	const fetchImpl: FetchLike =
		options.fetch ?? ((input, init) => fetch(input, init));
	const now = options.now ?? Date.now;
	let blockedUntil = 0;

	const rateLimited = () =>
		new TradingError("Steam is limiting backpack requests; try again shortly", {
			code: "steam_rate_limited",
			retryAt: new Date(blockedUntil),
			status: 503,
		});

	async function fetchPage(steamId: string, startAssetId?: string) {
		if (now() < blockedUntil) {
			throw rateLimited();
		}
		const url = new URL(
			`${INVENTORY_URL}/${steamId}/${TF2_APP_ID}/${TF2_CONTEXT_ID}`
		);
		url.searchParams.set("l", "english");
		url.searchParams.set("count", String(PAGE_SIZE));
		if (startAssetId) {
			url.searchParams.set("start_assetid", startAssetId);
		}
		let response: Response;
		try {
			response = await fetchImpl(url.toString(), {
				headers: { Accept: "application/json" },
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});
		} catch (error) {
			throw unavailable("Steam did not answer the backpack request", error);
		}
		if (response.status === 403 || response.status === 401) {
			throw new TradingError(
				"This Steam backpack is private; set the inventory to public in Steam's privacy settings",
				{ code: "inventory_private", status: 409 }
			);
		}
		if (response.status === 429) {
			blockedUntil = now() + retryDelay(response);
			throw rateLimited();
		}
		if (!response.ok) {
			throw unavailable(
				`Steam answered the backpack request with ${response.status}`
			);
		}
		const page = inventoryPageSchema.safeParse(
			await response.json().catch(() => null)
		);
		if (!page.success) {
			throw unavailable("Steam sent a backpack the board cannot read");
		}
		return page.data;
	}

	/** Adds the page starting after `start` to `backpack`, then the pages after it. */
	async function collect(
		steamId: string,
		backpack: SteamBackpack,
		start: string | undefined,
		pagesLeft: number
	): Promise<SteamBackpack> {
		const page = await fetchPage(steamId, start);
		backpack.assets.push(...(page.assets ?? []));
		for (const description of page.descriptions ?? []) {
			backpack.descriptions.set(
				descriptionKey(description.classid, description.instanceid),
				description
			);
		}
		if (page.more_items && page.last_assetid && pagesLeft > 1) {
			return collect(steamId, backpack, page.last_assetid, pagesLeft - 1);
		}
		return backpack;
	}

	return {
		fetchBackpack: (steamId) =>
			collect(
				steamId,
				{ assets: [], descriptions: new Map() },
				undefined,
				MAX_PAGES
			),
	};
}
