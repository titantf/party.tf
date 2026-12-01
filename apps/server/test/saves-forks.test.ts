// Saving someone's creation to one's saved list, and forking (copying) it
// into one's own creations. Also the per-user quotas on both.

import { describe, expect, test } from "bun:test";

import {
	MAX_SAVES_PER_KIND,
	type Visibility,
} from "@party.tf/api-client/contracts/common";
import { hudContract } from "@party.tf/api-client/contracts/hud";
import { loadoutContract } from "@party.tf/api-client/contracts/loadout";
import { Creation, CreationSave } from "@party.tf/db/models/creation.model";

import { actAs, bodyOf, call, createLoadout, newUser } from "./setup/app";

const create = (visibility: Visibility, name?: string) =>
	createLoadout(visibility, { name });

const read = async (slug: string) =>
	bodyOf(await call("GET", `/api/loadouts/${slug}`), loadoutContract.detail);

const savedList = async () =>
	bodyOf(await call("GET", "/api/loadouts/saved"), loadoutContract.page);

describe("save and unsave", () => {
	test("saving counts once per user and shows in the saved list", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const { slug } = await create("public");
		actAs(await newUser("Bob"));
		const first = await call("PUT", `/api/loadouts/${slug}/save`);
		expect(first.body).toEqual({ saveCount: 1, saved: true });
		const again = await call("PUT", `/api/loadouts/${slug}/save`);
		expect(again.body).toEqual({ saveCount: 1, saved: true });
		expect((await read(slug)).savedByMe).toBe(true);
		expect((await savedList()).items.map((row) => row.slug)).toEqual([slug]);
		actAs(await newUser("Carol"));
		await call("PUT", `/api/loadouts/${slug}/save`);
		expect(await read(slug)).toMatchObject({ saveCount: 2, savedByMe: true });
		// The owner has not saved it: the count is everyone's, savedByMe is the reader's.
		actAs(alice);
		expect(await read(slug)).toMatchObject({ saveCount: 2, savedByMe: false });
	});

	test("parallel saves count once per user", async () => {
		actAs(await newUser("Alice"));
		const { slug } = await create("public");
		const bob = await newUser("Bob");
		actAs(bob);
		const answers = await Promise.all(
			Array.from({ length: 8 }, () => call("PUT", `/api/loadouts/${slug}/save`))
		);
		for (const answer of answers) {
			expect(answer.status).toBe(200);
		}
		expect(await read(slug)).toMatchObject({ saveCount: 1, savedByMe: true });
		expect(await CreationSave.countDocuments({ userId: bob.userId })).toBe(1);
		const unsaves = await Promise.all(
			Array.from({ length: 8 }, () =>
				call("DELETE", `/api/loadouts/${slug}/save`)
			)
		);
		for (const answer of unsaves) {
			expect(answer.status).toBe(200);
		}
		expect(await read(slug)).toMatchObject({ saveCount: 0, savedByMe: false });
	});

	test("unsaving lowers the count once and never below zero", async () => {
		actAs(await newUser("Alice"));
		const { slug } = await create("unlisted");
		actAs(await newUser("Bob"));
		await call("PUT", `/api/loadouts/${slug}/save`);
		const removed = await call("DELETE", `/api/loadouts/${slug}/save`);
		expect(removed.body).toEqual({ saveCount: 0, saved: false });
		const again = await call("DELETE", `/api/loadouts/${slug}/save`);
		expect(again.body).toEqual({ saveCount: 0, saved: false });
	});

	test("going private drops other users' saves; deleting drops all saves", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const { slug } = await create("public");
		await call("PUT", `/api/loadouts/${slug}/save`);
		const bob = await newUser("Bob");
		actAs(bob);
		await call("PUT", `/api/loadouts/${slug}/save`);
		actAs(alice);
		const hidden = await call("PATCH", `/api/loadouts/${slug}`, {
			visibility: "private",
		});
		expect(hidden.body).toMatchObject({ saveCount: 1, savedByMe: true });
		actAs(bob);
		expect((await savedList()).items).toHaveLength(0);
		actAs(alice);
		await call("DELETE", `/api/loadouts/${slug}`);
		expect(await CreationSave.countDocuments({})).toBe(0);
	});

	test("the saved list is capped per kind", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const { slug } = await create("public");
		const bob = await newUser("Bob");
		const owner = (await Creation.findOne({ slug }).lean())?.ownerId;
		const filler = await Creation.insertMany(
			Array.from({ length: MAX_SAVES_PER_KIND }, (_, index) => ({
				kind: "loadout",
				name: `Filler ${index}`,
				ownerId: owner,
				payload: {},
				slug: `F${String(index).padStart(9, "0")}`,
				visibility: "public",
			}))
		);
		await CreationSave.insertMany(
			filler.map((doc) => ({
				creationId: doc._id,
				kind: "loadout",
				userId: bob.userId,
			}))
		);
		actAs(bob);
		const response = await call("PUT", `/api/loadouts/${slug}/save`);
		expect(response.status).toBe(409);
		expect(response.body).toMatchObject({ error: { code: "quota_exceeded" } });
	});
});

describe("fork", () => {
	test("a fork copies the payload into the caller's own private creation", async () => {
		actAs(await newUser("Alice"));
		const source = await create("public", "Original");
		const bob = await newUser("Bob");
		actAs(bob);
		const response = await call(
			"POST",
			`/api/loadouts/${source.slug}/fork`,
			{}
		);
		expect(response.status).toBe(201);
		const fork = bodyOf(response, loadoutContract.detail);
		expect(fork.owner.id).toBe(bob.userId);
		expect(fork.name).toBe("Original");
		expect(fork.visibility).toBe("private");
		expect(fork.payload).toEqual((await read(source.slug)).payload);
		expect(fork.forkedFrom).toEqual({ name: "Original", slug: source.slug });
		expect(fork.slug).not.toBe(source.slug);
		// The fork is Bob's to edit; the source is untouched.
		const renamed = await call("PATCH", `/api/loadouts/${fork.slug}`, {
			name: "My copy",
		});
		expect(renamed.status).toBe(200);
		expect((await read(source.slug)).name).toBe("Original");
	});

	test("a fork can be named and made public, and unlisted sources can be forked by slug", async () => {
		actAs(await newUser("Alice"));
		const source = await create("unlisted", "Hidden gem");
		actAs(await newUser("Bob"));
		const response = await call("POST", `/api/loadouts/${source.slug}/fork`, {
			name: "My gem",
			visibility: "public",
		});
		expect(response.body).toMatchObject({
			// The source is not public, so the fork does not point at it.
			forkedFrom: null,
			name: "My gem",
			visibility: "public",
		});
	});

	test("the fork link disappears when the source goes private", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const source = await create("public", "Original");
		actAs(await newUser("Bob"));
		const fork = bodyOf(
			await call("POST", `/api/loadouts/${source.slug}/fork`, {
				visibility: "public",
			}),
			loadoutContract.detail
		);
		expect(fork.forkedFrom?.slug).toBe(source.slug);
		actAs(alice);
		await call("PATCH", `/api/loadouts/${source.slug}`, {
			visibility: "private",
		});
		actAs(await newUser("Carol"));
		expect((await read(fork.slug)).forkedFrom).toBeNull();
	});

	test("creating and forking stop at the per-owner quota", async () => {
		const alice = await newUser("Alice");
		actAs(alice);
		const filler = Array.from(
			{ length: hudContract.limits.maxPerOwner },
			(_, index) => ({
				kind: "hud",
				name: `HUD ${index}`,
				ownerId: alice.userId,
				payload: { layout: {}, ratios: ["16:9"], schemaVersion: 1, tags: [] },
				slug: `H${String(index).padStart(9, "0")}`,
				visibility: "public",
			})
		);
		await Creation.insertMany(filler);
		const created = await call("POST", "/api/huds", {
			name: "One more",
			payload: { layout: {}, ratios: ["16:9"], schemaVersion: 1, tags: [] },
		});
		expect(created.status).toBe(409);
		expect(created.body).toMatchObject({ error: { code: "quota_exceeded" } });
		const forked = await call("POST", "/api/huds/H000000000/fork", {});
		expect(forked.status).toBe(409);
	});
});
