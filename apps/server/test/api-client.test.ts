// The typed client the web app imports, run against the real routes and
// database: every endpoint once, response schemas checked by the client, and
// server errors surfacing as ApiError.

import { describe, expect, test } from "bun:test";

import { ApiError } from "@party.tf/api-client/transport";
import { ZodError } from "zod";

import { actAs, client, newUser, scoutLoadout } from "./setup/app";

describe("api client against the server", () => {
	test("every loadout endpoint round-trips through the typed client", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const created = await client.loadouts.create(scoutLoadout());
		expect(created.owner).toEqual({ id: alice.userId, name: "Alice" });
		expect(created.savedByMe).toBe(false);

		const updated = await client.loadouts.update(created.slug, {
			name: "Fast Scout",
		});
		expect(updated.name).toBe("Fast Scout");
		expect((await client.loadouts.listMine()).items).toHaveLength(1);

		actAs(await newUser("Bob"));
		const browsed = await client.loadouts.browse({ class: "scout" });
		expect(browsed.items.map((row) => row.slug)).toEqual([created.slug]);
		expect(await client.loadouts.save(created.slug)).toEqual({
			saveCount: 1,
			saved: true,
		});
		expect((await client.loadouts.listSaved()).items[0]?.name).toBe(
			"Fast Scout"
		);
		const fork = await client.loadouts.fork(created.slug, { name: "Copy" });
		expect(fork.forkedFrom).toEqual({
			name: "Fast Scout",
			slug: created.slug,
		});
		expect(await client.loadouts.unsave(created.slug)).toEqual({
			saveCount: 0,
			saved: false,
		});
		await client.loadouts.remove(fork.slug);

		const gone = await client.loadouts.get(fork.slug).catch((error) => error);
		expect(gone).toBeInstanceOf(ApiError);
		expect(gone).toMatchObject({ code: "not_found", status: 404 });
	});

	test("HUDs and scenes share the same client surface", async () => {
		actAs(await newUser("Alice"));
		const hud = await client.huds.create({
			name: "Clean HUD",
			payload: {
				layout: { panels: [] },
				ratios: ["16:9"],
				schemaVersion: 1,
				tags: ["minimal"],
			},
			visibility: "public",
		});
		expect((await client.huds.get(hud.slug)).payload.layout).toEqual({
			panels: [],
		});
		const scene = await client.scenes.create({
			name: "Poster",
			payload: { class: "heavy", scene: { shots: [] }, schemaVersion: 1 },
		});
		expect(scene.visibility).toBe("private");
		expect((await client.scenes.listMine()).items[0]?.payload).toEqual({
			class: "heavy",
			schemaVersion: 1,
		});
	});

	test("server-side refusals arrive as ApiError with the issues", async () => {
		actAs(await newUser("Alice"));
		const refused = await client.loadouts
			.create(scoutLoadout({ items: [{ defindex: 99_999, slot: "primary" }] }))
			.catch((error) => error);
		expect(refused).toBeInstanceOf(ApiError);
		expect(refused).toMatchObject({ code: "validation", status: 400 });
		expect(refused instanceof ApiError && refused.issues[0]?.path).toBe(
			"payload.items.0.defindex"
		);
		actAs(null);
		const signedOut = await client.loadouts.listMine().catch((error) => error);
		expect(signedOut).toMatchObject({ code: "unauthorized", status: 401 });
	});

	test("the client refuses invalid input before sending it", () => {
		expect(() =>
			client.loadouts.create(scoutLoadout({}, { name: "" }))
		).toThrow(ZodError);
		expect(() => client.loadouts.get("not a slug")).toThrow(ZodError);
	});
});
