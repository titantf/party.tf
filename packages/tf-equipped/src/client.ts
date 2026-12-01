// Reading the equipped-items routes from a client: which URL to call, and
// what an answer means for the screen. Shared by the web hook and any other
// client so they all read answers the same way.

import {
	EQUIPPED_API_PATH,
	type Equipped,
	type EquippedErrorCode,
	equippedErrorSchema,
	equippedSchema,
} from "./contract";

/** Whose loadout to read: a SteamID64, a profile link or name, or (neither) the signed-in player's. */
export interface EquippedLookup {
	profile?: string;
	steamId?: string;
}

/** Why there is nothing to show: an error code of the API, an answer that is not the contract, or no answer. */
export type MissingReason = EquippedErrorCode | "malformed" | "network";

export type EquippedState =
	| { kind: "signed-out" }
	| { kind: "loading" }
	| { kind: "private"; fetchedAt: string; steamId: string }
	| { kind: "missing"; message?: string; reason: MissingReason }
	| { equipped: Equipped; kind: "ready" };

export type SettledEquippedState = Exclude<EquippedState, { kind: "loading" }>;

/** True when the lookup is the signed-in player's own loadout. */
export function isOwnLookup({ profile, steamId }: EquippedLookup): boolean {
	return !(steamId || profile);
}

/** The route path and query for a lookup. */
export function equippedPath(
	lookup: EquippedLookup,
	{ refresh = false }: { refresh?: boolean } = {}
): string {
	const query = new URLSearchParams();
	let path = `${EQUIPPED_API_PATH}/me`;
	if (lookup.steamId) {
		path = `${EQUIPPED_API_PATH}/player/${encodeURIComponent(lookup.steamId)}`;
	} else if (lookup.profile) {
		path = `${EQUIPPED_API_PATH}/player`;
		query.set("profile", lookup.profile);
	}
	if (refresh) {
		query.set("refresh", "1");
	}
	const search = query.toString();
	return search ? `${path}?${search}` : path;
}

const UNAUTHORIZED = 401;

/** What an answer of the equipped-items routes means for the screen. */
export function equippedStateOf(
	status: number,
	body: unknown
): SettledEquippedState {
	if (status === UNAUTHORIZED) {
		return { kind: "signed-out" };
	}
	if (status >= 200 && status < 300) {
		const answer = equippedSchema.safeParse(body);
		if (!answer.success) {
			return { kind: "missing", reason: "malformed" };
		}
		const equipped = answer.data;
		return equipped.private
			? {
					fetchedAt: equipped.fetchedAt,
					kind: "private",
					steamId: equipped.steamId,
				}
			: { equipped, kind: "ready" };
	}
	const problem = equippedErrorSchema.safeParse(body);
	return problem.success
		? {
				kind: "missing",
				message: problem.data.error.message,
				reason: problem.data.error.code,
			}
		: { kind: "missing", reason: "malformed" };
}

export interface FetchEquippedOptions {
	/** The API server's origin. */
	baseUrl: string;
	fetch?: typeof fetch;
	/** Skip the server's cache and read the backpack from Steam again. */
	refresh?: boolean;
	/** Aborting it rejects the promise with the abort reason. */
	signal?: AbortSignal;
}

/** Calls the route for a lookup and reads its answer. Sends the session cookie for /me. */
export async function fetchEquipped(
	lookup: EquippedLookup,
	{ baseUrl, fetch: fetchImpl = fetch, refresh, signal }: FetchEquippedOptions
): Promise<SettledEquippedState> {
	let response: Response;
	try {
		response = await fetchImpl(
			new URL(equippedPath(lookup, { refresh }), baseUrl),
			{
				cache: "no-store",
				credentials: "include",
				headers: { accept: "application/json" },
				signal,
			}
		);
	} catch (error) {
		if (signal?.aborted) {
			throw error;
		}
		return { kind: "missing", reason: "network" };
	}
	const body: unknown = await response.json().catch(() => null);
	return equippedStateOf(response.status, body);
}
