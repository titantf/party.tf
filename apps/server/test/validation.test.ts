// Validation: every input goes through the contract's schema and, for
// loadouts, the item catalog. Failures answer 400 with the issues, oversized
// bodies 413, and nothing is stored.

import { describe, expect, test } from "bun:test";

import { apiErrorBodySchema } from "@party.tf/api-client/contracts/common";
import { HUD_LAYOUT_BOUNDS } from "@party.tf/api-client/contracts/hud";
import { loadoutContract } from "@party.tf/api-client/contracts/loadout";
import { SCENE_MAX_BYTES } from "@party.tf/api-client/contracts/scene";
import { Creation } from "@party.tf/db/models/creation.model";

import {
	actAs,
	bodyOf,
	call,
	newUser,
	scoutLoadout,
	type TestResponse,
} from "./setup/app";

function expectInvalid(response: TestResponse, path?: string): void {
	expect(response.status).toBe(400);
	const { error } = bodyOf(response, apiErrorBodySchema);
	expect(error.code).toBe("validation");
	if (path !== undefined) {
		expect(error.issues?.map((issue) => issue.path)).toContain(path);
	}
}

type LoadoutOverrides = Parameters<typeof scoutLoadout>[0];

const postLoadout = (payload: LoadoutOverrides) =>
	call("POST", "/api/loadouts", scoutLoadout(payload));

/** Posts every case at once; each is refused with an issue at its path. */
async function expectAllInvalid(
	cases: readonly [LoadoutOverrides, string][]
): Promise<void> {
	await Promise.all(
		cases.map(async ([payload, path]) => {
			expectInvalid(await postLoadout(payload), path);
		})
	);
}

describe("loadout validation", () => {
	test("structural rules: class, slots, cosmetics, weapon-only qualities", async () => {
		actAs(await newUser("Alice"));
		const cases: [LoadoutOverrides, string][] = [
			[{ class: "civilian" as "scout" }, "payload.class"],
			[
				{
					items: [
						{ defindex: 13, slot: "primary" },
						{ defindex: 23, slot: "primary" },
					],
				},
				"payload.items.1",
			],
			[
				{
					items: [30_000, 30_001, 30_002, 30_003].map((defindex) => ({
						defindex,
						slot: "cosmetic" as const,
					})),
				},
				"payload.items.3",
			],
			[
				{ items: [{ australium: true, defindex: 30_000, slot: "cosmetic" }] },
				"payload.items.0",
			],
			[
				{
					items: [
						{ defindex: 13, slot: "primary" },
						{ defindex: 13, slot: "primary" },
					],
				},
				"payload.items.1",
			],
			[{ pose: "../../etc" }, "payload.pose"],
			[
				{ camera: { fov: 400, position: [0, 0, 0], target: [0, 0, 0] } },
				"payload.camera.fov",
			],
		];
		await expectAllInvalid(cases);
		expect(await Creation.countDocuments({})).toBe(0);
	});

	test("catalog rules: the item exists for the class, in its slot, with real styles and effects", async () => {
		actAs(await newUser("Alice"));
		const cases: [LoadoutOverrides, string][] = [
			[
				{ items: [{ defindex: 99_999, slot: "primary" }] },
				"payload.items.0.defindex",
			],
			// A soldier item on a scout.
			[
				{ items: [{ defindex: 18, slot: "primary" }] },
				"payload.items.0.defindex",
			],
			[
				{ items: [{ defindex: 13, slot: "secondary" }] },
				"payload.items.0.slot",
			],
			[
				{ items: [{ defindex: 30_000, slot: "cosmetic", style: 5 }] },
				"payload.items.0.style",
			],
			[
				{ items: [{ defindex: 30_001, slot: "cosmetic", style: 0 }] },
				"payload.items.0.style",
			],
			[
				{ items: [{ defindex: 30_000, slot: "cosmetic", unusual: 999 }] },
				"payload.items.0.unusual",
			],
			// Taunts are in the catalog but not wearable in a loadout.
			[
				{ items: [{ defindex: 1100, slot: "cosmetic" }] },
				"payload.items.0.defindex",
			],
		];
		await expectAllInvalid(cases);
		const valid = await postLoadout({
			items: [
				{ defindex: 13, festive: true, slot: "primary" },
				{
					defindex: 30_000,
					paint: 0xe7_b5_3b,
					slot: "cosmetic",
					style: 1,
					unusual: 13,
				},
			],
		});
		expect(valid.status).toBe(201);
	});

	test("an update is checked like a create, and must change something", async () => {
		actAs(await newUser("Alice"));
		const { slug } = bodyOf(await postLoadout({}), loadoutContract.detail);
		expectInvalid(await call("PATCH", `/api/loadouts/${slug}`, {}));
		expectInvalid(
			await call("PATCH", `/api/loadouts/${slug}`, {
				payload: scoutLoadout({ items: [{ defindex: 99_999, slot: "melee" }] })
					.payload,
			}),
			"payload.items.0.defindex"
		);
		expectInvalid(
			await call("PATCH", `/api/loadouts/${slug}`, { visibility: "secret" }),
			"visibility"
		);
	});
});

describe("request validation", () => {
	test("names, slugs, JSON and unknown fields", async () => {
		actAs(await newUser("Alice"));
		expectInvalid(
			await call("POST", "/api/loadouts", scoutLoadout({}, { name: "  " })),
			"name"
		);
		expectInvalid(
			await call(
				"POST",
				"/api/loadouts",
				scoutLoadout({}, { name: "Two\nlines" })
			),
			"name"
		);
		expectInvalid(await call("POST", "/api/loadouts", "{not json"));
		expectInvalid(await call("GET", "/api/loadouts/short"), "slug");
		expectInvalid(
			await call("POST", "/api/loadouts", {
				...scoutLoadout(),
				saveCount: 9000,
			})
		);
	});
});

describe("document bounds", () => {
	test("a HUD layout nested too deep is refused", async () => {
		actAs(await newUser("Alice"));
		let layout: Record<string, unknown> = {};
		for (let depth = 0; depth < HUD_LAYOUT_BOUNDS.maxDepth + 5; depth += 1) {
			layout = { child: layout };
		}
		expectInvalid(
			await call("POST", "/api/huds", {
				name: "Deep",
				payload: { layout, ratios: ["16:9"], schemaVersion: 1, tags: [] },
			}),
			"payload.layout"
		);
	});

	test("an unknown schemaVersion is refused", async () => {
		actAs(await newUser("Alice"));
		expectInvalid(
			await call("POST", "/api/scenes", {
				name: "Future",
				payload: { scene: {}, schemaVersion: 2 },
			}),
			"payload.schemaVersion"
		);
	});

	test("a scene over the byte cap is refused, a body over the request cap is 413", async () => {
		actAs(await newUser("Alice"));
		const justOver = "x".repeat(SCENE_MAX_BYTES - 100);
		expectInvalid(
			await call("POST", "/api/scenes", {
				name: "Big",
				payload: {
					scene: { a: justOver, b: "y".repeat(200) },
					schemaVersion: 1,
				},
			}),
			"payload.scene"
		);
		const tooLarge = await call("POST", "/api/scenes", {
			name: "Huge",
			payload: {
				scene: { a: "x".repeat(SCENE_MAX_BYTES * 2) },
				schemaVersion: 1,
			},
		});
		expect(tooLarge.status).toBe(413);
		expect(tooLarge.body).toMatchObject({
			error: { code: "payload_too_large" },
		});
		expect(await Creation.countDocuments({})).toBe(0);
	});
});
