import { afterEach, describe, expect, test } from "bun:test";

import { equippedSchema } from "@party.tf/tf-equipped";
import {
	FIXTURE_STEAM_ID,
	playerItemsAnswer,
	privateAnswer,
} from "@party.tf/tf-equipped/test-fixtures";

import { clearTestUser, setTestUser } from "../security/guards";
import { apiOn, errorCode, getJson, steamWith } from "./fake-steam";

const PRIVATE_STEAM_ID = "76561197960287930";
const UNKNOWN_STEAM_ID = "76561197960265729";

const steam = () =>
	steamWith({
		backpacks: {
			[FIXTURE_STEAM_ID]: playerItemsAnswer,
			[PRIVATE_STEAM_ID]: privateAnswer,
		},
		vanityNames: { robinwalker: FIXTURE_STEAM_ID },
	});

describe("GET /player/:steamId", () => {
	test("answers the contract for a public backpack", async () => {
		const fake = steam();
		const { body, response } = await getJson(
			apiOn(fake),
			`/player/${FIXTURE_STEAM_ID}`
		);
		expect(response.status).toBe(200);
		expect(response.headers.get("cache-control")).toBe("private, no-store");
		const equipped = equippedSchema.parse(body);
		expect(equipped.steamId).toBe(FIXTURE_STEAM_ID);
		expect(equipped.classes.soldier.head?.defindex).toBe(378);
		const [call] = fake.calls;
		expect(call?.origin).toBe("https://api.steampowered.com");
		expect(call?.searchParams.get("steamid")).toBe(FIXTURE_STEAM_ID);
	});

	test("a private backpack is a 200 with private set", async () => {
		const { body, response } = await getJson(
			apiOn(steam()),
			`/player/${PRIVATE_STEAM_ID}`
		);
		expect(response.status).toBe(200);
		expect(equippedSchema.parse(body).private).toBe(true);
	});

	test("an id with no account is a 404, a malformed one a 400 without calling Steam", async () => {
		const fake = steam();
		const api = apiOn(fake);
		const unknown = await getJson(api, `/player/${UNKNOWN_STEAM_ID}`);
		expect(unknown.response.status).toBe(404);
		expect(errorCode(unknown.body)).toBe("unknown_profile");
		const malformed = await getJson(api, "/player/12345");
		expect(malformed.response.status).toBe(400);
		expect(errorCode(malformed.body)).toBe("invalid_request");
		expect(fake.calls).toHaveLength(1);
	});
});

describe("the cache", () => {
	test("keeps a backpack five minutes; refresh=1 skips it", async () => {
		const fake = steam();
		const clock = { now: Date.parse("2026-11-30T12:00:00Z") };
		const api = apiOn(fake, { now: () => new Date(clock.now) });
		const path = `/player/${FIXTURE_STEAM_ID}`;
		await getJson(api, path);
		clock.now += 4 * 60_000;
		const cached = await getJson(api, path);
		expect(equippedSchema.parse(cached.body).fetchedAt).toBe(
			"2026-11-30T12:00:00.000Z"
		);
		expect(fake.calls).toHaveLength(1);
		await getJson(api, `${path}?refresh=1`);
		expect(fake.calls).toHaveLength(2);
		clock.now += 5 * 60_000;
		await getJson(api, path);
		expect(fake.calls).toHaveLength(3);
	});

	test("concurrent reads of one backpack make one Steam call", async () => {
		const fake = steam();
		const api = apiOn(fake);
		const path = `/player/${FIXTURE_STEAM_ID}`;
		const answers = await Promise.all([getJson(api, path), getJson(api, path)]);
		expect(answers.map(({ response }) => response.status)).toEqual([200, 200]);
		expect(fake.calls).toHaveLength(1);
	});

	test("refresh takes only 0 or 1", async () => {
		const { response } = await getJson(
			apiOn(steam()),
			`/player/${FIXTURE_STEAM_ID}?refresh=yes`
		);
		expect(response.status).toBe(400);
	});
});

describe("GET /player?profile=", () => {
	test("resolves a profile link's name once, case-insensitively", async () => {
		const fake = steam();
		const api = apiOn(fake);
		const link = encodeURIComponent(
			"https://steamcommunity.com/id/robinwalker/"
		);
		const first = await getJson(api, `/player?profile=${link}`);
		expect(equippedSchema.parse(first.body).steamId).toBe(FIXTURE_STEAM_ID);
		await getJson(api, "/player?profile=RobinWalker");
		const vanityCalls = fake.calls.filter((url) =>
			url.pathname.includes("ResolveVanityURL")
		);
		expect(vanityCalls).toHaveLength(1);
		expect(vanityCalls[0]?.searchParams.get("url_type")).toBe("1");
	});

	test("a /profiles/ link or bare SteamID64 skips the name lookup", async () => {
		const fake = steam();
		const link = encodeURIComponent(
			`https://steamcommunity.com/profiles/${FIXTURE_STEAM_ID}`
		);
		const { response } = await getJson(apiOn(fake), `/player?profile=${link}`);
		expect(response.status).toBe(200);
		expect(fake.calls.map((url) => url.pathname)).toEqual([
			"/IEconItems_440/GetPlayerItems/v1/",
		]);
	});

	test("an unknown name is a 404", async () => {
		const { body, response } = await getJson(
			apiOn(steam()),
			"/player?profile=nobody_here"
		);
		expect(response.status).toBe(404);
		expect(errorCode(body)).toBe("unknown_profile");
	});

	test.each(["", "?profile=", "?profile=a%20b", "?profile=x"])(
		"a missing or malformed profile (%p) is a 400 without calling Steam",
		async (query) => {
			const fake = steam();
			const { body, response } = await getJson(apiOn(fake), `/player${query}`);
			expect(response.status).toBe(400);
			expect(errorCode(body)).toBe("invalid_request");
			expect(fake.calls).toHaveLength(0);
		}
	);
});

describe("GET /me", () => {
	afterEach(clearTestUser);

	test("answers the signed-in player's own backpack", async () => {
		setTestUser({ steamId: FIXTURE_STEAM_ID, userId: "user-1" });
		const { body, response } = await getJson(apiOn(steam()), "/me");
		expect(response.status).toBe(200);
		expect(equippedSchema.parse(body).steamId).toBe(FIXTURE_STEAM_ID);
	});

	test("is a 401 signed out and a 403 without a linked Steam account", async () => {
		const fake = steam();
		const api = apiOn(fake);
		setTestUser(null);
		const signedOut = await getJson(api, "/me");
		expect(signedOut.response.status).toBe(401);
		expect(errorCode(signedOut.body)).toBe("unauthorized");
		setTestUser({ userId: "user-1" });
		const unlinked = await getJson(api, "/me");
		expect(unlinked.response.status).toBe(403);
		expect(errorCode(unlinked.body)).toBe("forbidden");
		expect(fake.calls).toHaveLength(0);
	});
});
