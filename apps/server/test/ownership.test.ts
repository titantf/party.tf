// Ownership: only the owner changes or deletes a creation, nobody else reads a
// private one, signed-out visitors cannot write, and the owner always comes
// from the session, never from the request.

import { describe, expect, test } from "bun:test";

import type { Visibility } from "@party.tf/api-client/contracts/common";
import { hudContract } from "@party.tf/api-client/contracts/hud";
import { loadoutContract } from "@party.tf/api-client/contracts/loadout";
import { sceneContract } from "@party.tf/api-client/contracts/scene";

import {
	actAs,
	bodyOf,
	call,
	createLoadout,
	newUser,
	scoutLoadout,
	type TestUser,
} from "./setup/app";

function createAs(user: TestUser, visibility: Visibility) {
	actAs(user);
	return createLoadout(visibility);
}

describe("ownership", () => {
	test("the owner is the signed-in user", async () => {
		const alice = await newUser("Alice");
		const created = await createAs(alice, "public");
		expect(created.owner).toEqual({ id: alice.userId, name: "Alice" });
	});

	test("an owner id in the body is refused, not trusted", async () => {
		const alice = await newUser("Alice");
		const bob = await newUser("Bob");
		actAs(alice);
		const response = await call("POST", "/api/loadouts", {
			...scoutLoadout(),
			ownerId: bob.userId,
		});
		expect(response.status).toBe(400);
	});

	test("signed-out visitors cannot create, edit, delete, save or fork", async () => {
		const alice = await newUser("Alice");
		const { slug } = await createAs(alice, "public");
		actAs(null);
		const attempts = [
			call("POST", "/api/loadouts", scoutLoadout()),
			call("PATCH", `/api/loadouts/${slug}`, { name: "Mine now" }),
			call("DELETE", `/api/loadouts/${slug}`),
			call("PUT", `/api/loadouts/${slug}/save`),
			call("POST", `/api/loadouts/${slug}/fork`, {}),
			call("GET", "/api/loadouts/mine"),
			call("GET", "/api/loadouts/saved"),
		];
		for (const response of await Promise.all(attempts)) {
			expect(response.status).toBe(401);
			expect(response.body).toMatchObject({
				error: { code: "unauthorized" },
			});
		}
	});

	test("another user cannot edit or delete a public loadout", async () => {
		const alice = await newUser("Alice");
		const bob = await newUser("Bob");
		const { slug } = await createAs(alice, "public");
		actAs(bob);
		const edit = await call("PATCH", `/api/loadouts/${slug}`, {
			name: "Stolen",
		});
		expect(edit.status).toBe(403);
		expect(edit.body).toMatchObject({ error: { code: "forbidden" } });
		const remove = await call("DELETE", `/api/loadouts/${slug}`);
		expect(remove.status).toBe(403);
		actAs(null);
		const read = await call("GET", `/api/loadouts/${slug}`);
		expect(read.body).toMatchObject({ name: "Stock Scout" });
	});

	test("another user cannot read, edit or delete a private loadout, and learns nothing", async () => {
		const alice = await newUser("Alice");
		const bob = await newUser("Bob");
		const { slug } = await createAs(alice, "private");
		actAs(bob);
		for (const response of await Promise.all([
			call("GET", `/api/loadouts/${slug}`),
			call("PATCH", `/api/loadouts/${slug}`, { name: "Stolen" }),
			call("DELETE", `/api/loadouts/${slug}`),
			call("PUT", `/api/loadouts/${slug}/save`),
			call("POST", `/api/loadouts/${slug}/fork`, {}),
		])) {
			// The same answer as a slug that does not exist.
			expect(response.status).toBe(404);
		}
		const missing = await call("GET", "/api/loadouts/ZZZZZZZZZZ");
		expect(missing.status).toBe(404);
		actAs(null);
		expect((await call("GET", `/api/loadouts/${slug}`)).status).toBe(404);
	});

	test("the owner can read, edit and delete their private loadout", async () => {
		const alice = await newUser("Alice");
		const { slug } = await createAs(alice, "private");
		actAs(alice);
		expect((await call("GET", `/api/loadouts/${slug}`)).status).toBe(200);
		const edit = await call("PATCH", `/api/loadouts/${slug}`, {
			name: "Renamed",
			visibility: "unlisted",
		});
		expect(edit.status).toBe(200);
		expect(edit.body).toMatchObject({
			name: "Renamed",
			visibility: "unlisted",
		});
		expect((await call("DELETE", `/api/loadouts/${slug}`)).status).toBe(204);
		expect((await call("GET", `/api/loadouts/${slug}`)).status).toBe(404);
	});

	test("list mine holds only the caller's own creations", async () => {
		const alice = await newUser("Alice");
		const bob = await newUser("Bob");
		await createAs(alice, "private");
		await createAs(alice, "public");
		await createAs(bob, "public");
		actAs(alice);
		const mine = await call("GET", "/api/loadouts/mine");
		const { items } = bodyOf(mine, loadoutContract.page);
		expect(items).toHaveLength(2);
		for (const item of items) {
			expect(item.owner.id).toBe(alice.userId);
		}
	});

	test("ownership holds for saved HUDs and scenes too", async () => {
		const alice = await newUser("Alice");
		const bob = await newUser("Bob");
		actAs(alice);
		const hud = await call("POST", "/api/huds", {
			name: "Clean HUD",
			payload: {
				layout: { panels: [] },
				ratios: ["16:9"],
				schemaVersion: 1,
				tags: [],
			},
			visibility: "private",
		});
		expect(hud.status).toBe(201);
		const scene = await call("POST", "/api/scenes", {
			name: "Poster",
			payload: { scene: { shots: [] }, schemaVersion: 1 },
			visibility: "public",
		});
		expect(scene.status).toBe(201);
		actAs(bob);
		const hudSlug = bodyOf(hud, hudContract.detail).slug;
		const sceneSlug = bodyOf(scene, sceneContract.detail).slug;
		expect((await call("GET", `/api/huds/${hudSlug}`)).status).toBe(404);
		expect(
			(await call("PATCH", `/api/scenes/${sceneSlug}`, { name: "Mine" })).status
		).toBe(403);
		expect((await call("DELETE", `/api/scenes/${sceneSlug}`)).status).toBe(403);
	});
});
