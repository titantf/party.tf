// Test helpers: the trading API mounted at /api/trading as the server mounts
// it, on the fixture catalog, a fake Steam and a clock the tests move. Requests
// go through the api-client contract, and every success response is parsed
// with the contract's response schema, so a test fails when the server
// drifts from the contract.

import { join } from "node:path";

import type { TradingEndpoint } from "@party.tf/api-client/trading";
import { tradingPath } from "@party.tf/api-client/trading";
import {
	type TradingErrorBody,
	tradingErrorBodySchema,
} from "@party.tf/api-client/trading/errors";
import {
	accountIdToSteamId,
	steamIdToAccountId,
} from "@party.tf/api-client/trading/steam";
import { User } from "@party.tf/db/models/auth.model";
import { Hono } from "hono";
import type { z } from "zod";

import { setTestUser } from "../../../src/security/guards";
import { loadCatalog } from "../../../src/trading/catalog/catalog";
import type { TradingDeps } from "../../../src/trading/context";
import { createInventoryService } from "../../../src/trading/inventory/inventory-service";
import { createSteamInventoryClient } from "../../../src/trading/inventory/steam-client";
import { tradingRoutes } from "../../../src/trading/routes";
import { createFakeSteam } from "./fake-steam";

export const FIXTURE_ASSETS = join(import.meta.dir, "../fixtures/assets");

const BASE_URL = "http://api.test";
/**
 * Clocks start at the real time: MongoDB's TTL monitor removes cached
 * backpacks by the real clock, so a clock in the past would lose them.
 */
const START = Date.now();

/** A clock the tests move by hand. */
export function createClock() {
	let time = START;
	return {
		advance(ms: number) {
			time += ms;
		},
		ms: () => time,
		now: () => new Date(time),
	};
}

/** A fresh trading API with its own fake Steam and clock. */
export async function createTradingTestApp() {
	const clock = createClock();
	const steam = createFakeSteam();
	const catalog = await loadCatalog(FIXTURE_ASSETS);
	const deps: TradingDeps = {
		catalog,
		inventory: createInventoryService({
			catalog,
			now: clock.ms,
			steam: createSteamInventoryClient({ fetch: steam.fetch, now: clock.ms }),
		}),
		now: clock.now,
	};
	const app = new Hono().route("/api/trading", tradingRoutes(deps));

	async function call<E extends TradingEndpoint>(
		endpoint: E,
		options: {
			body?: unknown;
			params?: Record<string, string | number>;
			query?: Record<string, string>;
		} = {}
	): Promise<ApiResult<z.infer<E["response"]>>> {
		const url = new URL(tradingPath(endpoint.path, options.params), BASE_URL);
		for (const [key, value] of Object.entries(options.query ?? {})) {
			url.searchParams.set(key, value);
		}
		const init: RequestInit = { method: endpoint.method };
		if (options.body !== undefined) {
			init.body =
				typeof options.body === "string"
					? options.body
					: JSON.stringify(options.body);
			init.headers = { "Content-Type": "application/json" };
		}
		const response = await app.request(url, init);
		const json: unknown = await response.json();
		if (response.status === endpoint.status) {
			return {
				data: endpoint.response.parse(json) as z.infer<E["response"]>,
				headers: response.headers,
				status: response.status,
			};
		}
		return {
			error: tradingErrorBodySchema.parse(json).error,
			headers: response.headers,
			status: response.status,
		};
	}

	return { app, call, clock, deps, steam };
}

export type TestApp = Awaited<ReturnType<typeof createTradingTestApp>>;

export type ApiResult<T> =
	| { data: T; error?: undefined; headers: Headers; status: number }
	| {
			data?: undefined;
			error: TradingErrorBody["error"];
			headers: Headers;
			status: number;
	  };

/** The data of a success, or a thrown error naming what came back instead. */
export function ok<T>(result: ApiResult<T>): T {
	if (result.error) {
		throw new Error(
			`Expected success, got ${result.status} ${result.error.code}: ${result.error.message}`
		);
	}
	return result.data as T;
}

export interface TestTrader {
	steamId: string;
	userId: string;
}

let nextAccount = 0;

/** A stored site user with a Steam id of its own. */
export async function newTrader(name: string): Promise<TestTrader> {
	const user = await User.create({
		email: `${name.toLowerCase()}-${crypto.randomUUID()}@example.test`,
		image: `https://avatars.example.test/${name}.jpg`,
		name,
	});
	nextAccount += 1;
	return {
		steamId: accountIdToSteamId(100_000 + nextAccount),
		userId: String(user._id),
	};
}

/** TEST ONLY: the guards act as this trader from now on; null is a signed-out visitor. */
export function actAs(trader: TestTrader | { userId: string } | null): void {
	setTestUser(trader);
}

/** The trade offer link of a trader's own Steam account. */
export function offerLink(trader: TestTrader, token = "AbCd1234"): string {
	return `https://steamcommunity.com/tradeoffer/new/?partner=${steamIdToAccountId(trader.steamId)}&token=${token}`;
}
