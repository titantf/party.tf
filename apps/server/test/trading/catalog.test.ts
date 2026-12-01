// Item search over the catalog files of the TF2 asset pipeline, on the test
// fixture and, when it is on this computer, on the real E:\party-tf\assets.

import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";

import { tradingApi } from "@party.tf/api-client/trading";

import { loadCatalog } from "../../src/trading/catalog/catalog";
import { createTradingTestApp, FIXTURE_ASSETS, ok } from "./setup/app";

const REAL_ASSETS = process.env.TF_ASSETS_DIR ?? "E:/party-tf/assets";

describe("item search", () => {
	test("finds items by name, class and slot, best matches first", async () => {
		const { call } = await createTradingTestApp();
		const search = async (query: Record<string, string>) =>
			ok(await call(tradingApi.catalog.search, { query })).map(
				(item) => item.name
			);

		expect(await search({ q: "rocket" })).toEqual([
			"Rocket Launcher",
			"Rocket Launcher",
			"Killstreak Rocket Launcher Kit",
		]);
		expect(await search({ q: "bills hat" })).toEqual(["Bill's Hat"]);
		expect(await search({ q: "black box" })).toEqual(["The Black Box"]);
		expect(await search({ class: "spy", slot: "secondary" })).toEqual([
			"Revolver",
		]);
		expect(await search({ limit: "2", q: "a" })).toHaveLength(2);
		// Exact names first, then names that start with the query.
		expect((await search({ q: "pistol" }))[0]).toBe("Pistol");
		expect(
			(await call(tradingApi.catalog.search, { query: { limit: "51" } })).status
		).toBe(400);
		expect(
			(await call(tradingApi.catalog.search, { query: { class: "civilian" } }))
				.status
		).toBe(400);
	});

	test("an item names every class that can use it", async () => {
		const { call } = await createTradingTestApp();
		const captain = ok(
			await call(tradingApi.catalog.item, { params: { defindex: 378 } })
		);
		expect(captain).toMatchObject({
			defindex: 378,
			// TF2's name for a Unique one: "The" for items the schema calls proper names.
			name: "The Team Captain",
			slot: "cosmetic",
		});
		expect(captain.classes).toHaveLength(9);
		expect(captain.iconUrl).toBe(
			"/assets/tf/icons/backpack/player/items/all_class/all_captain.webp"
		);
		expect(
			(await call(tradingApi.catalog.item, { params: { defindex: 424_242 } }))
				.status
		).toBe(404);
		expect(
			(await call(tradingApi.catalog.item, { params: { defindex: "rocket" } }))
				.status
		).toBe(400);
	});

	test("keys, metal, crates and tools are items too, with no class or slot", async () => {
		const { call } = await createTradingTestApp();
		const search = async (query: Record<string, string>) =>
			ok(await call(tradingApi.catalog.search, { query }));

		const keys = await search({ kind: "key" });
		expect(keys.map((item) => [item.defindex, item.name])).toEqual([
			[5021, "Mann Co. Supply Crate Key"],
			[5049, "Mann Co. Supply Crate Key"],
		]);
		expect(await search({ q: "refined" })).toEqual([
			{
				classes: [],
				defindex: 5002,
				iconUrl: "/assets/tf/icons/backpack/crafting/pile_of_junk3.webp",
				kind: "metal",
				name: "Refined Metal",
				slot: null,
			},
		]);
		expect((await search({ kind: "metal" })).map((item) => item.name)).toEqual([
			"Reclaimed Metal",
			"Refined Metal",
			"Scrap Metal",
		]);
		expect((await search({ q: "crate" })).map((item) => item.kind)).toEqual([
			"crate",
			"key",
			"key",
		]);
		expect((await search({ kind: "tool" })).map((item) => item.name)).toEqual([
			"Description Tag",
			"Killstreak Rocket Launcher Kit",
			"Name Tag",
			"Team Spirit",
			"Tour of Duty Ticket",
		]);
		// Weapons and cosmetics carry their kind as well.
		expect((await search({ q: "black box" }))[0]?.kind).toBe("weapon");
		expect((await search({ q: "team captain" }))[0]?.kind).toBe("cosmetic");
		// Class and slot filters only find equipment.
		expect(await search({ class: "soldier", q: "key" })).toEqual([]);
		expect(await search({ q: "refined", slot: "primary" })).toEqual([]);
		expect(
			(await call(tradingApi.catalog.search, { query: { kind: "hat" } })).status
		).toBe(400);
	});

	test("untradable trade goods are left out", async () => {
		const { call } = await createTradingTestApp();
		expect(
			(await call(tradingApi.catalog.item, { params: { defindex: 699 } }))
				.status
		).toBe(404);
		expect(
			ok(await call(tradingApi.catalog.search, { query: { q: "special" } }))
		).toEqual([]);
	});

	test("finds an item by its exact name, with or without a leading The", async () => {
		const catalog = await loadCatalog(FIXTURE_ASSETS);
		expect(catalog.itemByName("The Team Captain")?.defindex).toBe(378);
		expect(catalog.itemByName("team captain")?.defindex).toBe(378);
		expect(catalog.itemByName("Refined Metal")?.defindex).toBe(5002);
		// Names several items share answer nothing rather than a guess.
		expect(catalog.itemByName("Rocket Launcher")).toBeUndefined();
		expect(catalog.itemByName("Mann Co. Supply Crate Key")).toBeUndefined();
		expect(catalog.itemByName("Team Captains")).toBeUndefined();
	});

	test("the attributes a filter bar offers", async () => {
		const { call } = await createTradingTestApp();
		const attributes = ok(await call(tradingApi.catalog.attributes));
		expect(attributes.effects).toContainEqual({
			id: 13,
			name: "Burning Flames",
		});
		expect(attributes.effects.some((effect) => effect.id === 0)).toBe(false);
		expect(attributes.qualities).toContainEqual({ id: 5, name: "unusual" });
		expect(attributes.killstreakTiers.map((tier) => tier.name)).toEqual([
			"Killstreak",
			"Specialized Killstreak",
			"Professional Killstreak",
		]);
		expect(attributes.paints).toContainEqual({
			blu: 0x58_85_a2,
			id: 0xb8_38_3b,
			name: "Team Spirit",
		});
	});
});

describe.skipIf(!existsSync(`${REAL_ASSETS}/effects.json`))(
	"the real asset pipeline output",
	() => {
		test("loads and finds well-known items", async () => {
			const catalog = await loadCatalog(REAL_ASSETS);
			expect(catalog.item(18)?.name).toBe("Rocket Launcher");
			expect(catalog.item(378)?.classes.length).toBeGreaterThan(1);
			expect(catalog.search({ q: "team captain" })[0]?.name).toBe(
				"The Team Captain"
			);
			// Steam writes the name without "The" after a quality word.
			expect(catalog.itemByName("Team Captain")?.defindex).toBe(378);
			expect(catalog.effectIdByName("Burning Flames")).toBe(13);
			// Trade goods from trade_goods.py's trade-goods.json.
			expect(catalog.item(5021)).toMatchObject({
				kind: "key",
				name: "Mann Co. Supply Crate Key",
			});
			expect(catalog.itemByName("Refined Metal")?.defindex).toBe(5002);
			expect(
				catalog.search({ kind: "metal" }).map((item) => item.name)
			).toEqual(
				expect.arrayContaining([
					"Reclaimed Metal",
					"Refined Metal",
					"Scrap Metal",
				])
			);
			expect(catalog.search({ q: "tour of duty ticket" })[0]?.defindex).toBe(
				725
			);
			expect(catalog.search({ kind: "crate", limit: 50 })).toHaveLength(50);
			expect(catalog.search({ q: "name tag" })[0]?.kind).toBe("tool");
		});
	}
);
