// Test helpers: the creations API mounted under /api exactly as the server
// entry mounts it, on the fixture item catalog, plus users and requests.

import { join } from "node:path";

import { createApiClient } from "@party.tf/api-client";
import type { Visibility } from "@party.tf/api-client/contracts/common";
import {
	type Loadout,
	loadoutContract,
} from "@party.tf/api-client/contracts/loadout";
import { STOCK_SCOUT_PAYLOAD } from "@party.tf/api-client/contracts/loadout-samples";
import { User } from "@party.tf/db/models/auth.model";
import { Hono } from "hono";
import { z } from "zod";

import { createApi } from "../../src/api";
import { createFileCatalog } from "../../src/catalog/item-catalog";
import { setTestUser } from "../../src/security/guards";

export const FIXTURE_ASSETS = join(import.meta.dir, "../fixtures/assets");

const BASE_URL = "http://api.test/";

export const app = new Hono().route(
	"/api",
	createApi({ catalog: createFileCatalog(FIXTURE_ASSETS) })
);

export interface TestUser {
	userId: string;
}

/** A stored account, so owner names resolve like they do in production. */
export async function newUser(name: string): Promise<TestUser> {
	const user = await User.create({
		email: `${name.toLowerCase()}-${crypto.randomUUID()}@example.test`,
		name,
	});
	// The auth schema declares _id without `required`, so its type allows null.
	if (!user._id) {
		throw new Error(`User ${name} was stored without an id`);
	}
	return { userId: user._id.toString() };
}

/** TEST ONLY: the guards act as this user from now on; null is a signed-out visitor. */
export function actAs(user: TestUser | null): void {
	setTestUser(user);
}

export interface TestResponse {
	body: unknown;
	status: number;
}

/** One raw request: the body is sent as JSON unless it is already a string. */
export async function call(
	method: string,
	path: string,
	body?: unknown
): Promise<TestResponse> {
	const init: RequestInit = { method };
	if (body !== undefined) {
		init.body = typeof body === "string" ? body : JSON.stringify(body);
		init.headers = { "Content-Type": "application/json" };
	}
	const response = await app.request(new URL(path, BASE_URL), init);
	const text = await response.text();
	return { body: text ? JSON.parse(text) : null, status: response.status };
}

/**
 * The body of a raw response read through a contract schema, so a test only
 * reads what the contract promises and a response off the contract fails.
 */
export function bodyOf<Schema extends z.ZodType>(
	response: TestResponse,
	schema: Schema
): z.output<Schema> {
	return z.parse(schema, response.body);
}

/** The typed client the web app uses, talking to the test app in process. */
export const client = createApiClient({
	baseUrl: BASE_URL,
	fetch: async (url, init) => await app.request(url, init),
});

/** Stores a Stock Scout loadout as the current test user; fails the test unless it is created. */
export async function createLoadout(
	visibility: Visibility,
	{
		name,
		payload,
	}: { name?: string; payload?: Partial<Loadout["Payload"]> } = {}
): Promise<Loadout["Detail"]> {
	const response = await call(
		"POST",
		"/api/loadouts",
		scoutLoadout(payload, { name: name ?? "Stock Scout", visibility })
	);
	if (response.status !== 201) {
		throw new Error(
			`Creating a loadout answered ${response.status}: ${JSON.stringify(response.body)}`
		);
	}
	return bodyOf(response, loadoutContract.detail);
}

/** A valid Stock Scout loadout, public by default; fields can be overridden per test. */
export function scoutLoadout(
	payload: Partial<Loadout["Payload"]> = {},
	input: Partial<Omit<Loadout["CreateInput"], "payload">> = {}
): Loadout["CreateInput"] {
	return {
		name: "Stock Scout",
		payload: { ...STOCK_SCOUT_PAYLOAD, ...payload },
		visibility: "public",
		...input,
	};
}
