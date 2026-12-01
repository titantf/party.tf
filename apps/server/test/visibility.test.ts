// Visibility and browsing: public creations are listed, unlisted ones are
// readable by slug only, private ones by their owner only. Browse filters,
// sorts and pages.

import { describe, expect, test } from "bun:test";

import type { Visibility } from "@party.tf/api-client/contracts/common";
import { hudContract } from "@party.tf/api-client/contracts/hud";
import {
	type Loadout,
	loadoutContract,
} from "@party.tf/api-client/contracts/loadout";

import { actAs, bodyOf, call, createLoadout, newUser } from "./setup/app";

const SOLDIER: Partial<Loadout["Payload"]> = {
	class: "soldier",
	items: [
		{ defindex: 18, slot: "primary" },
		{ defindex: 10, slot: "secondary" },
		{ defindex: 6, slot: "melee" },
	],
};

const create = (
	name: string,
	visibility: Visibility,
	payload?: Partial<Loadout["Payload"]>
) => createLoadout(visibility, { name, payload });

async function browse(query = ""): Promise<Loadout["Page"]> {
	const response = await call("GET", `/api/loadouts${query}`);
	expect(response.status).toBe(200);
	return bodyOf(response, loadoutContract.page);
}

const postHud = (name: string, tags: string[], layout: object = {}) =>
	call("POST", "/api/huds", {
		name,
		payload: { layout, ratios: ["16:9", "4:3"], schemaVersion: 1, tags },
		visibility: "public",
	});

describe("visibility", () => {
	test("browse lists public creations only, to visitors too", async () => {
		actAs(await newUser("Alice"));
		await create("Public one", "public");
		await create("Unlisted one", "unlisted");
		await create("Private one", "private");
		actAs(null);
		const page = await browse();
		expect(page.items.map((row) => row.name)).toEqual(["Public one"]);
	});

	test("unlisted creations open by slug for anyone, private ones only for the owner", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const unlisted = await create("Unlisted one", "unlisted");
		const hidden = await create("Private one", "private");
		actAs(null);
		expect((await call("GET", `/api/loadouts/${unlisted.slug}`)).status).toBe(
			200
		);
		expect((await call("GET", `/api/loadouts/${hidden.slug}`)).status).toBe(
			404
		);
		actAs(alice);
		const mine = await call("GET", "/api/loadouts/mine");
		expect(bodyOf(mine, loadoutContract.page).items).toHaveLength(2);
	});

	test("a slug of one kind is not found under another kind", async () => {
		actAs(await newUser("Alice"));
		const loadout = await create("Public one", "public");
		expect((await call("GET", `/api/huds/${loadout.slug}`)).status).toBe(404);
	});

	test("list rows carry the preview, the full document carries everything", async () => {
		actAs(await newUser("Alice"));
		const hud = await postHud("Clean HUD", ["minimal"], {
			panels: [{ id: "health" }],
		});
		const { slug } = bodyOf(hud, hudContract.detail);
		const {
			items: [row],
		} = bodyOf(await call("GET", "/api/huds"), hudContract.page);
		expect(row?.payload).toEqual({
			ratios: ["16:9", "4:3"],
			schemaVersion: 1,
			tags: ["minimal"],
		});
		const full = bodyOf(
			await call("GET", `/api/huds/${slug}`),
			hudContract.detail
		);
		expect(full.payload.layout).toEqual({ panels: [{ id: "health" }] });
	});

	test("browse filters by class, and HUDs by tag", async () => {
		actAs(await newUser("Alice"));
		await create("Scout", "public");
		await create("Soldier", "public", SOLDIER);
		const soldiers = await browse("?class=soldier");
		expect(soldiers.items.map((row) => row.name)).toEqual(["Soldier"]);
		expect((await call("GET", "/api/loadouts?class=civilian")).status).toBe(
			400
		);
		await Promise.all([
			postHud("minimal", ["minimal"]),
			postHud("comp dark", ["comp", "dark"]),
		]);
		const dark = bodyOf(
			await call("GET", "/api/huds?tag=dark"),
			hudContract.page
		);
		expect(dark.items.map((row) => row.name)).toEqual(["comp dark"]);
	});

	test("browse sorts by newest and by most saved", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const first = await create("First", "public");
		await create("Second", "public");
		const newest = await browse();
		expect(newest.items.map((row) => row.name)).toEqual(["Second", "First"]);
		actAs(await newUser("Bob"));
		await call("PUT", `/api/loadouts/${first.slug}/save`);
		const saved = await browse("?sort=saves");
		expect(saved.items.map((row) => [row.name, row.saveCount])).toEqual([
			["First", 1],
			["Second", 0],
		]);
	});

	test("browse pages with hasMore and refuses oversized pages", async () => {
		actAs(await newUser("Alice"));
		// One after another: the page order is newest first.
		await create("A", "public");
		await create("B", "public");
		await create("C", "public");
		const first = await browse("?limit=2");
		expect(first.items.map((row) => row.name)).toEqual(["C", "B"]);
		expect(first.hasMore).toBe(true);
		const second = await browse("?limit=2&page=2");
		expect(second.items.map((row) => row.name)).toEqual(["A"]);
		expect(second.hasMore).toBe(false);
		expect((await call("GET", "/api/loadouts?limit=500")).status).toBe(400);
		expect((await call("GET", "/api/loadouts?page=1000")).status).toBe(400);
	});
});
