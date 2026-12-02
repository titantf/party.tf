// The two Steam Web API calls the equipped-items routes make: a player's TF2
// backpack (IEconItems_440/GetPlayerItems) and a custom profile name to its
// SteamID64 (ISteamUser/ResolveVanityURL). The key rides in the query string,
// so no request URL, fetch error or Steam text leaves this module: every
// failure becomes an EquippedProblem with a fixed message.

import { isSteamId64 } from "@party.tf/tf-equipped";
import { z } from "zod";

import { EquippedProblem } from "./errors";

const STEAM_API_ORIGIN = "https://api.steampowered.com";
const DEFAULT_TIMEOUT_MS = 8000;
/** ResolveVanityURL's "success" values. */
const VANITY_FOUND = 1;
const VANITY_NO_MATCH = 42;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_TOO_MANY_REQUESTS = 429;

export interface SteamWebApiOptions {
	fetch?: typeof fetch;
	/** The Steam Web API key; undefined or empty when none is configured. */
	key: string | undefined;
	/** How long one call may take, body included. */
	timeoutMs?: number;
}

export interface SteamWebApi {
	/** The GetPlayerItems answer as Steam sent it, for fromPlayerItems to read. */
	playerItems: (steamId: string) => Promise<unknown>;
	/** The SteamID64 behind a custom profile name. */
	resolveVanity: (name: string) => Promise<string>;
}

const vanityAnswerSchema = z.object({
	response: z.object({
		steamid: z.string().optional(),
		success: z.number(),
	}),
});

/** GetPlayerItems answers some of its own statuses with an HTTP error; its body still says which. */
const resultStatusSchema = z.object({
	result: z.object({ status: z.number() }),
});

/** The JSON in text, or undefined when it is not JSON. */
function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		// Not JSON: undefined tells the caller there is no answer to read.
	}
}

function httpProblem(status: number): EquippedProblem {
	if (status === HTTP_UNAUTHORIZED || status === HTTP_FORBIDDEN) {
		return new EquippedProblem(
			503,
			"not_configured",
			"Steam refused the server's API key"
		);
	}
	if (status === HTTP_TOO_MANY_REQUESTS) {
		return new EquippedProblem(
			503,
			"steam_unavailable",
			"Steam is limiting this server's calls, try again in a minute"
		);
	}
	return new EquippedProblem(
		502,
		"steam_unavailable",
		`Steam answered with HTTP ${status}`
	);
}

export function createSteamWebApi({
	fetch: fetchImpl = fetch,
	key,
	timeoutMs = DEFAULT_TIMEOUT_MS,
}: SteamWebApiOptions): SteamWebApi {
	async function call(
		method: string,
		params: Record<string, string>
	): Promise<unknown> {
		if (!key) {
			throw new EquippedProblem(
				503,
				"not_configured",
				"The server has no Steam API key"
			);
		}
		const url = new URL(`/${method}/`, STEAM_API_ORIGIN);
		url.search = new URLSearchParams({ ...params, key }).toString();
		const signal = AbortSignal.timeout(timeoutMs);
		let response: Response;
		let text: string;
		try {
			response = await fetchImpl(url, {
				headers: { accept: "application/json" },
				signal,
			});
			text = await response.text();
		} catch {
			// biome-ignore lint/style/useErrorCause: the fetch error is not kept as a cause, its text can hold the request URL and the URL holds the key
			throw signal.aborted
				? new EquippedProblem(
						504,
						"steam_timeout",
						`Steam did not answer within ${timeoutMs / 1000} s`
					)
				: new EquippedProblem(
						502,
						"steam_unavailable",
						"Steam could not be reached"
					);
		}
		const body = parseJson(text);
		if (!(response.ok || resultStatusSchema.safeParse(body).success)) {
			throw httpProblem(response.status);
		}
		if (body === undefined) {
			throw new EquippedProblem(
				502,
				"steam_unavailable",
				"Steam sent an answer that is not JSON"
			);
		}
		return body;
	}

	return {
		playerItems: (steamId) =>
			call("IEconItems_440/GetPlayerItems/v1", { steamid: steamId }),
		async resolveVanity(name) {
			const answer = vanityAnswerSchema.safeParse(
				await call("ISteamUser/ResolveVanityURL/v1", {
					url_type: "1",
					vanityurl: name,
				})
			);
			const found = answer.success ? answer.data.response : undefined;
			const steamId = found?.steamid;
			if (found?.success === VANITY_FOUND && steamId && isSteamId64(steamId)) {
				return steamId;
			}
			if (found?.success === VANITY_NO_MATCH) {
				throw new EquippedProblem(
					404,
					"unknown_profile",
					`No Steam profile is named "${name}"`
				);
			}
			throw new EquippedProblem(
				502,
				"steam_unavailable",
				"Steam could not look up the profile name"
			);
		},
	};
}
