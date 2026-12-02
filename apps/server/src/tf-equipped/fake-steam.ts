// TEST ONLY: a fake Steam Web API for the route tests (no network in tests),
// and the equipped-items API mounted on it as the server mounts it.

import { EQUIPPED_API_PATH, equippedErrorSchema } from "@party.tf/tf-equipped";
import { Hono } from "hono";

import { createEquippedApi, type EquippedApiOptions } from "./index";

/** Stands in for the Steam Web API key in tests. */
export const TEST_STEAM_KEY = "test-steam-key-5f0c9b";

/** What the fake answers one call with: a JSON body, raw text, or a failure. */
export type SteamReply =
	| { body: unknown; status?: number }
	| { status?: number; text: string }
	| "hang"
	| "offline";

export interface FakeSteam {
	/** Every URL the server called, key included. */
	calls: URL[];
	fetch: typeof fetch;
}

function abortedBy(signal: AbortSignal | null | undefined): Promise<never> {
	return new Promise((_, reject) => {
		signal?.addEventListener("abort", () => reject(signal.reason));
	});
}

export function fakeSteam(reply: (url: URL) => SteamReply): FakeSteam {
	const calls: URL[] = [];
	const fake = (input: string | URL | Request, init?: RequestInit) => {
		const url = new URL(input instanceof Request ? input.url : input);
		calls.push(url);
		const answer = reply(url);
		if (answer === "hang") {
			return abortedBy(init?.signal);
		}
		if (answer === "offline") {
			// A real fetch error names the URL, and the URL holds the key.
			return Promise.reject(new TypeError(`fetch failed: ${url.href}`));
		}
		const status = answer.status ?? 200;
		return Promise.resolve(
			"text" in answer
				? new Response(answer.text, { status })
				: Response.json(answer.body, { status })
		);
	};
	return { calls, fetch: fake as typeof fetch };
}

/** A Steam with these backpacks (GetPlayerItems answers by SteamID64) and profile names. */
export function steamWith({
	backpacks = {},
	vanityNames = {},
}: {
	backpacks?: Record<string, unknown>;
	vanityNames?: Record<string, string>;
}): FakeSteam {
	return fakeSteam((url) => {
		if (url.pathname === "/IEconItems_440/GetPlayerItems/v1/") {
			const steamId = url.searchParams.get("steamid") ?? "";
			return {
				body: backpacks[steamId] ?? { result: { status: 18 } },
			};
		}
		if (url.pathname === "/ISteamUser/ResolveVanityURL/v1/") {
			const name = (url.searchParams.get("vanityurl") ?? "").toLowerCase();
			const steamId = vanityNames[name];
			return {
				body: {
					response: steamId
						? { steamid: steamId, success: 1 }
						: { message: "No match", success: 42 },
				},
			};
		}
		return { body: null, status: 404 };
	});
}

/** The API on a fake Steam, mounted at its path as the server entry mounts it. */
export function apiOn(
	steam: FakeSteam,
	options: Partial<EquippedApiOptions> = {}
): Hono {
	return new Hono().route(
		EQUIPPED_API_PATH,
		createEquippedApi({ fetch: steam.fetch, key: TEST_STEAM_KEY, ...options })
	);
}

/** GET a path under the API's mount point; the answer's status, headers and JSON body. */
export async function getJson(app: Hono, path: string) {
	const response = await app.request(`${EQUIPPED_API_PATH}${path}`);
	return { body: (await response.json()) as unknown, response };
}

/** The error code of an error answer; throws when the body is not one. */
export function errorCode(body: unknown): string {
	return equippedErrorSchema.parse(body).error.code;
}
