// Inventory import: Steam's backpack JSON to the board's items, paging,
// private backpacks, Steam's rate limits, and the short cache in MongoDB.

import { describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";
import { InventorySnapshot } from "@party.tf/db/models/trading/inventory.model";

import { loadCatalog } from "../../src/trading/catalog/catalog";
import {
	createInventoryService,
	INVENTORY_TTL_MS,
	MIN_REFRESH_MS,
	STALE_LIMIT_MS,
} from "../../src/trading/inventory/inventory-service";
import { createSteamInventoryClient } from "../../src/trading/inventory/steam-client";
import {
	actAs,
	createClock,
	createTradingTestApp,
	FIXTURE_ASSETS,
	newTrader,
	ok,
} from "./setup/app";
import { setUpTradingDatabase } from "./setup/database";
import { createFakeSteam } from "./setup/fake-steam";
import {
	australiumRocketLauncher,
	numberedBillsHat,
	scattergun,
	unusualCaptain,
} from "./setup/steam-items";

setUpTradingDatabase();

const STEAM_ID = "76561198000000001";

async function importer() {
	const clock = createClock();
	const steam = createFakeSteam();
	const catalog = await loadCatalog(FIXTURE_ASSETS);
	const client = createSteamInventoryClient({
		fetch: steam.fetch,
		now: clock.ms,
	});
	return {
		clock,
		inventory: createInventoryService({
			catalog,
			now: clock.ms,
			steam: client,
		}),
		steam,
	};
}

describe("mapping Steam's items", () => {
	test("reads defindex, quality, effect, paint, killstreak, australium and craft number", async () => {
		const { inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [
			unusualCaptain("1", "Burning Flames", "Team Spirit"),
			australiumRocketLauncher("2"),
			numberedBillsHat("3", 42),
			scattergun("4", { lines: ["( Not Usable in Crafting )"] }),
			scattergun("5", { tradable: false }),
		]);
		const { items, stale, totalAssets } = await inventory.get(STEAM_ID);
		expect(stale).toBe(false);
		expect(totalAssets).toBe(5);
		const [captain, launcher, hat, uncraftable, untradable] = items;

		expect(captain?.spec).toEqual({
			australium: false,
			craftable: true,
			defindex: 378,
			effect: 13,
			elevatedStrange: false,
			festivized: false,
			killstreak: 0,
			paint: 0xb8_38_3b,
			quality: "unusual",
		});
		expect(captain?.name).toBe("Burning Flames Team Captain");
		expect(captain?.iconUrl).toBe(
			"/assets/tf/icons/backpack/player/items/all_class/all_captain.webp"
		);
		expect(captain?.classes).toHaveLength(9);

		expect(launcher?.spec).toMatchObject({
			australium: true,
			defindex: 205,
			killstreak: 3,
			quality: "strange",
		});
		expect(launcher?.name).toBe(
			"Strange Professional Killstreak Australium Rocket Launcher"
		);
		expect(launcher?.classes).toEqual(["soldier"]);

		expect(hat?.spec).toMatchObject({
			craftable: true,
			craftNumber: 42,
			defindex: 126,
			quality: "unique",
		});
		expect(uncraftable?.spec.craftable).toBe(false);
		expect(untradable?.tradable).toBe(false);
	});

	test("items without app_data are found by an unambiguous catalog name", async () => {
		const { inventory, steam } = await importer();
		const tag = (category: string, internal_name: string) => ({
			category,
			internal_name,
		});
		steam.setBackpack(STEAM_ID, [
			{
				assetId: "1",
				name: "Strange Scattergun",
				tags: [tag("Quality", "strange"), tag("Class", "Scout")],
			},
			// Two catalog items are called Pistol (22 and 23): no guess.
			{ assetId: "2", name: "Pistol", tags: [tag("Quality", "Unique")] },
			// Not a TF2 item the board can name: no quality.
			{ assetId: "3", name: "Mystery Box" },
		]);
		const { items, totalAssets } = await inventory.get(STEAM_ID);
		expect(totalAssets).toBe(3);
		expect(items).toHaveLength(1);
		expect(items[0]?.spec).toMatchObject({ defindex: 13, quality: "strange" });
	});

	test("items outside the catalog keep Steam's name and icon", async () => {
		const { inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [
			{
				assetId: "9",
				// A hat newer than the asset pipeline's last run.
				defindex: 32_000,
				name: "Brand New Hat",
				tags: [{ category: "Class", internal_name: "Scout" }],
			},
		]);
		const [hat] = (await inventory.get(STEAM_ID)).items;
		expect(hat?.name).toBe("Brand New Hat");
		expect(hat?.iconUrl).toBe(
			"https://community.cloudflare.steamstatic.com/economy/image/icon-9"
		);
		expect(hat?.classes).toEqual(["scout"]);
	});

	test("keys, metal and tools come from the catalog, their names left whole", async () => {
		const { inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [
			{ assetId: "1", defindex: 5021, name: "Mann Co. Supply Crate Key" },
			{ assetId: "2", defindex: 5002, name: "Refined Metal" },
			{ assetId: "3", defindex: 5726, name: "Killstreak Rocket Launcher Kit" },
			// Without app_data, found by the whole name before attribute words are taken off.
			{
				assetId: "4",
				name: "Killstreak Rocket Launcher Kit",
				tags: [{ category: "Quality", internal_name: "Unique" }],
			},
		]);
		const { items } = await inventory.get(STEAM_ID);
		expect(items.map((item) => [item.spec.defindex, item.name])).toEqual([
			[5021, "Mann Co. Supply Crate Key"],
			[5002, "Refined Metal"],
			[5726, "Killstreak Rocket Launcher Kit"],
			[5726, "Killstreak Rocket Launcher Kit"],
		]);
		for (const item of items) {
			expect(item.classes).toEqual([]);
			expect(item.spec).toMatchObject({
				australium: false,
				elevatedStrange: false,
				festivized: false,
				killstreak: 0,
				quality: "unique",
			});
		}
		expect(items[0]?.iconUrl).toBe(
			"/assets/tf/icons/backpack/player/items/crafting/key.webp"
		);
	});
});

describe("asking Steam", () => {
	test("pages through a backpack larger than one page", async () => {
		const { inventory, steam } = await importer();
		const items = Array.from({ length: 2500 }, (_unused, index) =>
			scattergun(String(index + 1))
		);
		steam.setBackpack(STEAM_ID, items);
		const result = await inventory.get(STEAM_ID);
		expect(result.items).toHaveLength(2500);
		expect(steam.requests).toHaveLength(2);
		expect(steam.requests[0]).toBe(
			`https://steamcommunity.com/inventory/${STEAM_ID}/440/2?l=english&count=2000`
		);
		expect(steam.requests[1]).toContain("start_assetid=2000");
	});

	test("a private backpack is a 409 inventory_private", async () => {
		const { call, steam } = await createTradingTestApp();
		const trader = await newTrader("Private");
		actAs(trader);
		steam.failWith({ status: 403 });
		const result = await call(tradingApi.inventory);
		expect(result.status).toBe(409);
		expect(result.error?.code).toBe("inventory_private");
	});

	test("after a 429 the board stops asking Steam until the wait is over", async () => {
		const { call, clock, steam } = await createTradingTestApp();
		actAs(await newTrader("Limited"));
		steam.failWith({ headers: { "Retry-After": "120" }, status: 429 });
		const first = await call(tradingApi.inventory);
		expect(first.status).toBe(503);
		expect(first.error?.code).toBe("steam_rate_limited");
		expect(first.error?.retryAt).toBe(
			new Date(clock.ms() + 120_000).toISOString()
		);
		expect(first.headers.get("Retry-After")).toBeTruthy();

		steam.failWith(undefined);
		clock.advance(60_000);
		expect((await call(tradingApi.inventory)).error?.code).toBe(
			"steam_rate_limited"
		);
		expect(steam.requests).toHaveLength(1);

		clock.advance(61_000);
		expect((await call(tradingApi.inventory)).status).toBe(200);
		expect(steam.requests).toHaveLength(2);
	});

	test("Steam errors and unreadable answers are a 502 steam_unavailable", async () => {
		const { call, steam } = await createTradingTestApp();
		actAs(await newTrader("Unlucky"));
		steam.failWith({ status: 500 });
		expect((await call(tradingApi.inventory)).error?.code).toBe(
			"steam_unavailable"
		);
		steam.failWith({ body: "<html>busy</html>", status: 200 });
		const garbled = await call(tradingApi.inventory);
		expect(garbled.status).toBe(502);
		expect(garbled.error?.code).toBe("steam_unavailable");
	});
});

describe("the cache", () => {
	test("serves a fresh import without asking Steam, and refreshes at most once a minute", async () => {
		const { clock, inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [scattergun("1")]);
		await inventory.get(STEAM_ID);
		await inventory.get(STEAM_ID);
		expect(steam.requests).toHaveLength(1);

		await inventory.get(STEAM_ID, { refresh: true });
		expect(steam.requests).toHaveLength(1);
		clock.advance(MIN_REFRESH_MS);
		steam.setBackpack(STEAM_ID, [scattergun("1"), scattergun("2")]);
		expect(
			(await inventory.get(STEAM_ID, { refresh: true })).items
		).toHaveLength(2);
		expect(steam.requests).toHaveLength(2);

		clock.advance(INVENTORY_TTL_MS);
		await inventory.get(STEAM_ID);
		expect(steam.requests).toHaveLength(3);
		expect(await InventorySnapshot.countDocuments({ steamId: STEAM_ID })).toBe(
			1
		);
	});

	test("concurrent requests share one Steam request", async () => {
		const { inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [scattergun("1")]);
		await Promise.all([
			inventory.get(STEAM_ID),
			inventory.get(STEAM_ID),
			inventory.get(STEAM_ID),
		]);
		expect(steam.requests).toHaveLength(1);
	});

	test("when Steam fails, an import under an hour old is served as stale", async () => {
		const { clock, inventory, steam } = await importer();
		steam.setBackpack(STEAM_ID, [scattergun("1")]);
		await inventory.get(STEAM_ID);
		clock.advance(INVENTORY_TTL_MS + 1);
		steam.failWith({ status: 502 });
		const stale = await inventory.get(STEAM_ID);
		expect(stale.stale).toBe(true);
		expect(stale.items).toHaveLength(1);

		clock.advance(STALE_LIMIT_MS);
		await expect(inventory.get(STEAM_ID)).rejects.toMatchObject({
			code: "steam_unavailable",
		});
	});

	test("the import route needs a linked Steam account and parses through the contract", async () => {
		const { call, steam } = await createTradingTestApp();
		actAs(null);
		expect((await call(tradingApi.inventory)).status).toBe(401);
		const trader = await newTrader("NoSteam");
		actAs({ userId: trader.userId });
		expect((await call(tradingApi.inventory)).status).toBe(403);

		actAs(trader);
		steam.setBackpack(trader.steamId, [unusualCaptain("77")]);
		const inventory = ok(
			await call(tradingApi.inventory, { query: { refresh: "true" } })
		);
		expect(inventory.steamId).toBe(trader.steamId);
		expect(inventory.items[0]?.assetId).toBe("77");
		expect(
			(await call(tradingApi.inventory, { query: { refresh: "maybe" } })).status
		).toBe(400);
	});
});
