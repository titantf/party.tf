// backpack.tf-style classifieds: buy and sell orders priced in keys and metal
// only, the order book of an item, and matching buy orders against sell
// orders.

import { beforeEach, describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";

import { actAs, ok } from "./setup/app";
import { setUpTradingBoard } from "./setup/board";
import { postBuyOrder, postSellOrder } from "./setup/posts";
import { australiumRocketLauncher, unusualCaptain } from "./setup/steam-items";

const FLAMES = { defindex: 378, effect: 13, quality: "unusual" };

const board = setUpTradingBoard(
	{ buyer: "Buyer", seller: "Seller" },
	({ seller, t }) => {
		t.steam.setBackpack(seller.steamId, [
			unusualCaptain("101", "Burning Flames"),
			unusualCaptain("102", "Scorching Flames"),
			australiumRocketLauncher("103"),
		]);
	}
);

describe("prices", () => {
	test("orders are refused unless priced in whole keys and scrap", async () => {
		actAs(board.buyer);
		const prices: unknown[] = [
			{ keys: 0, scrap: 0 },
			{ keys: 1.5, scrap: 0 },
			{ keys: -2, scrap: 9 },
			{ keys: "10", scrap: 0 },
			{ keys: 1, scrap: 0, usd: 20 },
			{ dollars: 20 },
			20,
		];
		const results = await Promise.all(
			prices.map((price) =>
				board.t.call(tradingApi.classifieds.create, {
					body: { intent: "buy", price, spec: FLAMES },
				})
			)
		);
		for (const result of results) {
			expect(result.status).toBe(400);
			expect(result.error?.code).toBe("validation");
		}
		const noPrice = await board.t.call(tradingApi.classifieds.create, {
			body: { intent: "buy", spec: FLAMES },
		});
		expect(noPrice.error?.issues?.some((issue) => issue.path === "price")).toBe(
			true
		);
	});

	test("an edit keeps to the same price rules", async () => {
		const { order } = await postBuyOrder(board.t, board.buyer, FLAMES, {
			keys: 50,
			scrap: 0,
		});
		const bad = await board.t.call(tradingApi.classifieds.update, {
			body: { price: { keys: 0, scrap: 0 } },
			params: { id: order.id },
		});
		expect(bad.status).toBe(400);
		const good = ok(
			await board.t.call(tradingApi.classifieds.update, {
				body: { price: { keys: 52, scrap: 12 } },
				params: { id: order.id },
			})
		);
		expect(good.price).toEqual({ keys: 52, scrap: 12 });
	});
});

describe("orders", () => {
	test("a sell order takes its item from the seller's backpack", async () => {
		const { order } = await postSellOrder(board.t, board.seller, "101", {
			keys: 60,
			scrap: 0,
		});
		expect(order.intent).toBe("sell");
		expect(order.assetId).toBe("101");
		expect(order.item.name).toBe("Burning Flames Team Captain");
		const again = await board.t.call(tradingApi.classifieds.create, {
			body: { assetId: "101", intent: "sell", price: { keys: 59, scrap: 0 } },
		});
		expect(again.status).toBe(409);
		const missing = await board.t.call(tradingApi.classifieds.create, {
			body: { assetId: "999", intent: "sell", price: { keys: 1, scrap: 0 } },
		});
		expect(missing.error?.code).toBe("item_unavailable");
	});

	test("a buy order names its item by spec, checked against the catalog", async () => {
		const { order } = await postBuyOrder(board.t, board.buyer, FLAMES, {
			keys: 55,
			scrap: 0,
		});
		expect(order.assetId).toBeNull();
		expect(order.item.name).toBe("Burning Flames Team Captain");
		const unknown = await board.t.call(tradingApi.classifieds.create, {
			body: {
				intent: "buy",
				price: { keys: 1, scrap: 0 },
				spec: { defindex: 999_999 },
			},
		});
		expect(unknown.status).toBe(400);
		// Buy orders state what they want; an asset id belongs to sell orders.
		const mixed = await board.t.call(tradingApi.classifieds.create, {
			body: {
				assetId: "101",
				intent: "buy",
				price: { keys: 1, scrap: 0 },
				spec: FLAMES,
			},
		});
		expect(mixed.status).toBe(400);
	});

	test("keys, metal, crates and tools can be bought by spec", async () => {
		actAs(board.buyer);
		const buy = (spec: Record<string, unknown>) =>
			board.t.call(tradingApi.classifieds.create, {
				body: { intent: "buy", price: { keys: 0, scrap: 9 }, spec },
			});
		const bought = await Promise.all(
			[5021, 5022, 5020, 5726].map((defindex) =>
				buy({ defindex, quality: "unique" })
			)
		);
		expect(bought.map((result) => ok(result).order.item.name)).toEqual([
			"Mann Co. Supply Crate Key",
			"Mann Co. Supply Crate",
			"Name Tag",
			"Killstreak Rocket Launcher Kit",
		]);
		// Weapon and cosmetic attributes do not fit a tool.
		const refused = await Promise.all(
			[
				{ defindex: 5020, killstreak: 3 },
				{ defindex: 5020, paint: 0xb8_38_3b },
				{ australium: true, defindex: 5021 },
			].map(buy)
		);
		expect(refused.map((result) => result.error?.code)).toEqual([
			"validation",
			"validation",
			"validation",
		]);
	});
});

describe("matching", () => {
	test("a new sell order lists the buy orders that already pay its ask", async () => {
		await postBuyOrder(board.t, board.buyer, FLAMES, { keys: 55, scrap: 0 });
		const anyEffect = await postBuyOrder(
			board.t,
			board.buyer,
			{ defindex: 378, quality: "unusual" },
			{ keys: 58, scrap: 9 }
		);
		await postBuyOrder(
			board.t,
			board.buyer,
			{ defindex: 378, effect: 14 },
			{ keys: 90, scrap: 0 }
		);
		await postBuyOrder(board.t, board.buyer, FLAMES, { keys: 70, scrap: 0 });
		// Pays more keys but less metal than the ask: keys and metal are never converted.
		await postBuyOrder(board.t, board.buyer, FLAMES, { keys: 80, scrap: 0 });

		const { matches, order } = await postSellOrder(
			board.t,
			board.seller,
			"101",
			{ keys: 56, scrap: 9 }
		);
		expect(matches.map((match) => match.price)).toEqual([
			{ keys: 58, scrap: 9 },
		]);
		expect(matches[0]?.id).toBe(anyEffect.order.id);
		const again = ok(
			await board.t.call(tradingApi.classifieds.matches, {
				params: { id: order.id },
			})
		);
		expect(again.map((match) => match.id)).toEqual([anyEffect.order.id]);
	});

	test("a new buy order lists the sell orders it can afford, cheapest first, not the buyer's own", async () => {
		await postSellOrder(board.t, board.seller, "101", { keys: 60, scrap: 0 });
		await postSellOrder(board.t, board.seller, "102", { keys: 40, scrap: 0 });
		board.t.steam.setBackpack(board.buyer.steamId, [
			unusualCaptain("301", "Burning Flames"),
		]);
		await postSellOrder(board.t, board.buyer, "301", { keys: 30, scrap: 0 });

		const { matches } = await postBuyOrder(
			board.t,
			board.buyer,
			{ defindex: 378, quality: "unusual" },
			{ keys: 65, scrap: 0 }
		);
		expect(
			matches.map((match) => [match.owner.name, match.price.keys])
		).toEqual([
			["Seller", 40],
			["Seller", 60],
		]);
		const flamesOnly = await postBuyOrder(board.t, board.buyer, FLAMES, {
			keys: 65,
			scrap: 0,
		});
		expect(flamesOnly.matches.map((match) => match.assetId)).toEqual(["101"]);
	});
});

describe("order book and browsing", () => {
	beforeEach(async () => {
		await postSellOrder(board.t, board.seller, "101", { keys: 64, scrap: 0 });
		await postSellOrder(board.t, board.seller, "102", { keys: 61, scrap: 0 });
		await postSellOrder(board.t, board.seller, "103", { keys: 3, scrap: 0 });
		await postBuyOrder(board.t, board.buyer, FLAMES, { keys: 52, scrap: 0 });
		await postBuyOrder(
			board.t,
			board.buyer,
			{ defindex: 378 },
			{ keys: 58, scrap: 0 }
		);
		await postBuyOrder(
			board.t,
			board.buyer,
			{ defindex: 378, effect: 14 },
			{ keys: 59, scrap: 0 }
		);
		actAs(null);
	});

	test("the book of an item: highest bids and lowest asks first", async () => {
		const book = ok(
			await board.t.call(tradingApi.classifieds.book, {
				query: { defindex: "378", effect: "13" },
			})
		);
		expect(book.buys.map((order) => order.price.keys)).toEqual([58, 52]);
		expect(book.sells.map((order) => order.price.keys)).toEqual([64]);

		const all = ok(
			await board.t.call(tradingApi.classifieds.book, {
				query: { defindex: "378" },
			})
		);
		expect(all.buys.map((order) => order.price.keys)).toEqual([59, 58, 52]);
		expect(all.sells.map((order) => order.price.keys)).toEqual([61, 64]);
		expect(
			(await board.t.call(tradingApi.classifieds.book, { query: {} })).status
		).toBe(400);
	});

	test("browse by intent, item and attributes", async () => {
		const browse = async (query: Record<string, string>) =>
			ok(
				await board.t.call(tradingApi.classifieds.browse, { query })
			).items.map((order) => `${order.intent} ${order.price.keys}`);
		expect((await browse({})).length).toBe(6);
		expect(await browse({ intent: "sell", quality: "unusual" })).toEqual([
			"sell 61",
			"sell 64",
		]);
		expect(await browse({ australium: "true", intent: "sell" })).toEqual([
			"sell 3",
		]);
		expect((await browse({ effect: "14" })).sort()).toEqual([
			"buy 58",
			"buy 59",
			"sell 61",
		]);
		expect(
			(await browse({ intent: "buy", ownerId: board.buyer.userId })).length
		).toBe(3);
	});
});
