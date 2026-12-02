import { describe, expect, test } from "bun:test";

import {
	equippedPath,
	equippedStateOf,
	fetchEquipped,
	fromPlayerItems,
	isOwnLookup,
} from "../src";
import {
	FIXTURE_STEAM_ID,
	playerItemsAnswer,
	privateAnswer,
} from "./player-items.fixture";

const equipped = fromPlayerItems(playerItemsAnswer, {
	steamId: FIXTURE_STEAM_ID,
});
const privateBackpack = fromPlayerItems(privateAnswer, {
	steamId: FIXTURE_STEAM_ID,
});
/** A fetch that answers every call with the same response, and records the calls. */
function answering(status: number, body: unknown) {
	const calls: { init?: RequestInit; url: string }[] = [];
	const fake = (input: string | URL | Request, init?: RequestInit) => {
		calls.push({ init, url: String(input) });
		return Promise.resolve(Response.json(body, { status }));
	};
	return { calls, fetch: fake as typeof fetch };
}

describe("equippedPath", () => {
	test("picks the route for each lookup", () => {
		expect(equippedPath({})).toBe("/api/tf/equipped/me");
		expect(equippedPath({ steamId: FIXTURE_STEAM_ID })).toBe(
			`/api/tf/equipped/player/${FIXTURE_STEAM_ID}`
		);
		expect(
			equippedPath({ profile: "https://steamcommunity.com/id/robin walker" })
		).toBe(
			"/api/tf/equipped/player?profile=https%3A%2F%2Fsteamcommunity.com%2Fid%2Frobin+walker"
		);
		expect(equippedPath({}, { refresh: true })).toBe(
			"/api/tf/equipped/me?refresh=1"
		);
	});

	test("a Steam id wins over a profile", () => {
		expect(
			equippedPath({ profile: "robinwalker", steamId: FIXTURE_STEAM_ID })
		).toBe(`/api/tf/equipped/player/${FIXTURE_STEAM_ID}`);
		expect(isOwnLookup({})).toBe(true);
		expect(isOwnLookup({ profile: "robinwalker" })).toBe(false);
	});
});

describe("equippedStateOf", () => {
	test("a loadout is ready, a private backpack is private", () => {
		expect(equippedStateOf(200, equipped)).toEqual({
			equipped,
			kind: "ready",
		});
		expect(equippedStateOf(200, privateBackpack)).toEqual({
			fetchedAt: privateBackpack.fetchedAt,
			kind: "private",
			steamId: FIXTURE_STEAM_ID,
		});
	});

	test("401 is signed out; API errors are missing with their code", () => {
		expect(equippedStateOf(401, null)).toEqual({ kind: "signed-out" });
		expect(
			equippedStateOf(404, {
				error: { code: "unknown_profile", message: "No such profile" },
			})
		).toEqual({
			kind: "missing",
			message: "No such profile",
			reason: "unknown_profile",
		});
	});

	test("anything off the contract is missing as malformed", () => {
		expect(equippedStateOf(200, { classes: {} })).toEqual({
			kind: "missing",
			reason: "malformed",
		});
		expect(equippedStateOf(502, "Bad Gateway")).toEqual({
			kind: "missing",
			reason: "malformed",
		});
	});
});

describe("fetchEquipped", () => {
	test("calls the route on the server with the session cookie", async () => {
		const server = answering(200, equipped);
		const state = await fetchEquipped(
			{ profile: "robinwalker" },
			{ baseUrl: "https://api.party.tf", fetch: server.fetch, refresh: true }
		);
		expect(state).toEqual({ equipped, kind: "ready" });
		expect(server.calls).toHaveLength(1);
		expect(server.calls[0]?.url).toBe(
			"https://api.party.tf/api/tf/equipped/player?profile=robinwalker&refresh=1"
		);
		expect(server.calls[0]?.init?.credentials).toBe("include");
	});

	test("no answer is missing for the network", async () => {
		const offline = (() =>
			Promise.reject(new TypeError("fetch failed"))) as unknown as typeof fetch;
		expect(
			await fetchEquipped(
				{},
				{ baseUrl: "http://localhost:3000", fetch: offline }
			)
		).toEqual({ kind: "missing", reason: "network" });
	});

	test("an aborted call rejects instead of settling", async () => {
		const controller = new AbortController();
		const aborting = ((_url: unknown, init?: RequestInit) => {
			controller.abort();
			return Promise.reject(init?.signal?.reason);
		}) as unknown as typeof fetch;
		await expect(
			fetchEquipped(
				{},
				{
					baseUrl: "http://localhost:3000",
					fetch: aborting,
					signal: controller.signal,
				}
			)
		).rejects.toThrow();
	});
});
