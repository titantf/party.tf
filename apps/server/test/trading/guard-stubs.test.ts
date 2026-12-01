// Until the security pass implements them, the guards and the moderator
// check refuse to run outside tests, so no trading route can be reached with
// a forged identity; and the test-only override cannot be switched on in
// production.

import { afterEach, describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";

import { clearTestUser, setTestUser } from "../../src/security/guards";
import { setTestModerators } from "../../src/security/moderator";
import { createTradingTestApp } from "./setup/app";

afterEach(() => {
	clearTestUser();
	setTestModerators(null);
});

describe("guard stubs", () => {
	test("every guarded route fails closed without the test override", async () => {
		const { app } = await createTradingTestApp();
		const guarded = [
			tradingApi.inventory,
			tradingApi.listings.create,
			tradingApi.listings.mine,
			tradingApi.classifieds.create,
			tradingApi.moderation.reports,
		];
		const responses = await Promise.all(
			guarded.map((endpoint) =>
				app.request(`http://api.test${endpoint.path}`, {
					body: endpoint.method === "POST" ? "{}" : undefined,
					method: endpoint.method,
				})
			)
		);
		expect(responses.map((response) => response.status)).toEqual(
			guarded.map(() => 500)
		);
	});

	test("the override refuses to run in production", () => {
		const previous = process.env.NODE_ENV;
		process.env.NODE_ENV = "production";
		try {
			expect(() => setTestUser({ userId: "u1" })).toThrow("test-only");
			expect(() => setTestModerators(["u1"])).toThrow("test-only");
		} finally {
			process.env.NODE_ENV = previous;
		}
	});
});
