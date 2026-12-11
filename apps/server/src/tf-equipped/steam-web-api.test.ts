import { describe, expect, test } from "bun:test";

import { FIXTURE_STEAM_ID } from "@party.tf/tf-equipped/test-fixtures";

import {
	apiOn,
	errorCode,
	fakeSteam,
	getJson,
	type SteamReply,
	TEST_STEAM_KEY,
} from "./fake-steam";

const PLAYER = `/player/${FIXTURE_STEAM_ID}`;

/** The answer to PLAYER when every Steam call gets `reply`. */
async function playerWhenSteam(reply: SteamReply) {
	const steam = fakeSteam(() => reply);
	const answer = await getJson(apiOn(steam, { timeoutMs: 20 }), PLAYER);
	return { ...answer, steam };
}

const failures: [string, SteamReply, number, string][] = [
	[
		"a refused key (401)",
		{ status: 401, text: "Unauthorized" },
		503,
		"not_configured",
	],
	[
		"a refused key (403)",
		{ status: 403, text: "<html>Forbidden</html>" },
		503,
		"not_configured",
	],
	[
		"a Steam error",
		{ status: 500, text: "Internal Server Error" },
		502,
		"steam_unavailable",
	],
	[
		"a rate limit",
		{ status: 429, text: "Too Many Requests" },
		503,
		"steam_unavailable",
	],
	[
		"an answer that is not JSON",
		{ text: "<html>Steam is down</html>" },
		502,
		"steam_unavailable",
	],
	[
		"an unknown GetPlayerItems status",
		{ body: { result: { status: 2 } } },
		502,
		"steam_unavailable",
	],
	[
		"JSON that is not an answer",
		{ body: { unexpected: true } },
		502,
		"steam_unavailable",
	],
	["no connection", "offline", 502, "steam_unavailable"],
	["no answer in time", "hang", 504, "steam_timeout"],
];

describe("Steam Web API failures", () => {
	test.each(failures)("%s answers %#", async (_name, reply, status, code) => {
		const { body, response } = await playerWhenSteam(reply);
		expect(response.status).toBe(status);
		expect(errorCode(body)).toBe(code);
		const text = JSON.stringify(body);
		expect(text).not.toContain(TEST_STEAM_KEY);
		expect(text).not.toContain("steampowered");
	});

	test.each([undefined, ""])(
		"no key configured (%p) is a 503 without calling Steam",
		async (key) => {
			const steam = fakeSteam(() => ({ body: {} }));
			const { body, response } = await getJson(apiOn(steam, { key }), PLAYER);
			expect(response.status).toBe(503);
			expect(errorCode(body)).toBe("not_configured");
			expect(steam.calls).toHaveLength(0);
		}
	);

	test("the key goes to Steam in the query string", async () => {
		const { steam } = await playerWhenSteam({
			body: { result: { status: 1 } },
		});
		expect(steam.calls[0]?.searchParams.get("key")).toBe(TEST_STEAM_KEY);
	});

	test("a GetPlayerItems status sent with an HTTP error is still read", async () => {
		const { response } = await playerWhenSteam({
			body: { result: { status: 15 } },
			status: 403,
		});
		expect(response.status).toBe(200);
	});

	test("Steam text that echoes the key never reaches the answer", async () => {
		const { body } = await playerWhenSteam({
			body: { result: { status: 8, statusDetail: TEST_STEAM_KEY } },
		});
		expect(errorCode(body)).toBe("invalid_request");
		expect(JSON.stringify(body)).not.toContain(TEST_STEAM_KEY);
	});

	test("a profile name Steam cannot look up is steam_unavailable", async () => {
		const steam = fakeSteam(() => ({ body: { response: { success: 2 } } }));
		const { body, response } = await getJson(
			apiOn(steam),
			"/player?profile=robinwalker"
		);
		expect(response.status).toBe(502);
		expect(errorCode(body)).toBe("steam_unavailable");
	});
});
