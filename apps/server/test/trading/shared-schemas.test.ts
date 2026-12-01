// The shared rules in @party.tf/api-client/trading: prices in keys and metal
// only, Steam ids and trade offer links, item specs, naming and query parsing.

import { describe, expect, test } from "bun:test";

import { tradingApi, tradingPath } from "@party.tf/api-client/trading";
import { classifiedInputSchema } from "@party.tf/api-client/trading/classified";
import {
	itemSpecSchema,
	specKey,
} from "@party.tf/api-client/trading/item-spec";
import { listingBrowseSchema } from "@party.tf/api-client/trading/listing";
import { specSatisfies } from "@party.tf/api-client/trading/match";
import { specDisplayName } from "@party.tf/api-client/trading/naming";
import {
	comparePrices,
	formatPrice,
	priceCovers,
	priceSchema,
	refinedToScrap,
	scrapToRefined,
} from "@party.tf/api-client/trading/price";
import {
	accountIdToSteamId,
	steamId64Schema,
	steamIdToAccountId,
	tradeOfferPartner,
	tradeOfferUrlSchema,
} from "@party.tf/api-client/trading/steam";

describe("prices are keys and metal only", () => {
	test("metal is counted in whole scrap and written in refined", () => {
		expect(refinedToScrap("1.33")).toBe(12);
		expect(refinedToScrap("0.11")).toBe(1);
		expect(refinedToScrap("2")).toBe(18);
		expect(refinedToScrap("0.88")).toBe(8);
		// Not a whole number of scrap, a ninth scrap, or not a number at all.
		expect(refinedToScrap("1.5")).toBeUndefined();
		expect(refinedToScrap("0.99")).toBeUndefined();
		expect(refinedToScrap("$5")).toBeUndefined();
		expect(scrapToRefined(12)).toBe("1.33");
		expect(scrapToRefined(9)).toBe("1");
		expect(scrapToRefined(1)).toBe("0.11");
		expect(formatPrice({ keys: 2, scrap: 12 })).toBe("2 keys, 1.33 ref");
		expect(formatPrice({ keys: 1, scrap: 0 })).toBe("1 key");
	});

	test("a price must be a positive whole amount of keys and scrap", () => {
		expect(priceSchema.safeParse({ keys: 1, scrap: 3 }).success).toBe(true);
		expect(priceSchema.safeParse({ keys: 0, scrap: 0 }).success).toBe(false);
		expect(priceSchema.safeParse({ keys: -1, scrap: 9 }).success).toBe(false);
		expect(priceSchema.safeParse({ keys: 1.5, scrap: 0 }).success).toBe(false);
		expect(priceSchema.safeParse({ keys: "1", scrap: 0 }).success).toBe(false);
		expect(priceSchema.safeParse({ keys: 100_001, scrap: 0 }).success).toBe(
			false
		);
	});

	test("no real-money field is accepted anywhere in a price", () => {
		for (const money of [
			{ keys: 1, scrap: 0, usd: 5 },
			{ cents: 500, keys: 0, scrap: 9 },
			{ currency: "USD", keys: 1, scrap: 0 },
		]) {
			expect(priceSchema.safeParse(money).success).toBe(false);
		}
		const order = classifiedInputSchema.safeParse({
			intent: "buy",
			price: { keys: 1, scrap: 0 },
			priceUsd: 2.5,
			spec: { defindex: 378 },
		});
		expect(order.success).toBe(false);
	});

	test("a bid covers an ask only in both keys and metal", () => {
		expect(priceCovers({ keys: 2, scrap: 9 }, { keys: 2, scrap: 9 })).toBe(
			true
		);
		expect(priceCovers({ keys: 3, scrap: 0 }, { keys: 2, scrap: 9 })).toBe(
			false
		);
		expect(comparePrices({ keys: 1, scrap: 0 }, { keys: 0, scrap: 90 })).toBe(
			1
		);
	});
});

describe("Steam ids and trade offer links", () => {
	const steamId = "76561198000000001";

	test("SteamID64 and account id convert both ways", () => {
		expect(steamId64Schema.safeParse(steamId).success).toBe(true);
		expect(steamId64Schema.safeParse("76561197960265728").success).toBe(false);
		expect(steamId64Schema.safeParse("12345").success).toBe(false);
		// Text that is no number at all fails the format check and stops there.
		expect(steamId64Schema.safeParse("not-a-steam-id").success).toBe(false);
		expect(accountIdToSteamId(steamIdToAccountId(steamId))).toBe(steamId);
	});

	test("only Steam's exact trade offer link format is accepted", () => {
		const good = `https://steamcommunity.com/tradeoffer/new/?partner=${steamIdToAccountId(steamId)}&token=Ab_d-234`;
		expect(tradeOfferUrlSchema.safeParse(good).success).toBe(true);
		expect(tradeOfferPartner(good)).toBe(steamIdToAccountId(steamId));
		for (const bad of [
			good.replace("https://", "http://"),
			good.replace("steamcommunity.com", "steamcommunity.com.evil.test"),
			good.replace("steamcommunity.com", "steamcommunlty.com"),
			`${good}&extra=1`,
			good.replace("token=Ab_d-234", "token=short"),
			"https://steamcommunity.com/tradeoffer/new/?token=Ab_d-234&partner=1",
		]) {
			expect(tradeOfferUrlSchema.safeParse(bad).success).toBe(false);
		}
	});
});

describe("item specs", () => {
	const flamesCaptain = {
		craftable: true,
		defindex: 378,
		effect: 13,
		quality: "unusual" as const,
	};

	test("a requirement accepts any value of the attributes it leaves out", () => {
		expect(specSatisfies(flamesCaptain, { defindex: 378 })).toBe(true);
		expect(specSatisfies(flamesCaptain, { defindex: 378, effect: 13 })).toBe(
			true
		);
		expect(specSatisfies(flamesCaptain, { defindex: 378, effect: 14 })).toBe(
			false
		);
		expect(specSatisfies(flamesCaptain, { defindex: 126 })).toBe(false);
		// The candidate has no paint, so a paint requirement is not met.
		expect(
			specSatisfies(flamesCaptain, { defindex: 378, paint: 0xb8_38_3b })
		).toBe(false);
	});

	test("specKey is the same for the same attributes in any order", () => {
		expect(specKey({ defindex: 378, effect: 13, quality: "unusual" })).toBe(
			specKey({ defindex: 378, effect: 13, quality: "unusual" })
		);
		expect(specKey({ defindex: 378, effect: 13 })).not.toBe(
			specKey({ defindex: 378, effect: 14 })
		);
		expect(itemSpecSchema.safeParse({ defindex: 378, sheen: 1 }).success).toBe(
			false
		);
	});

	test("names follow TF2's own word order", () => {
		expect(
			specDisplayName(
				{ defindex: 378, quality: "unusual" },
				"Team Captain",
				"Burning Flames"
			)
		).toBe("Burning Flames Team Captain");
		expect(
			specDisplayName(
				{ australium: true, defindex: 205, killstreak: 3, quality: "strange" },
				"Rocket Launcher"
			)
		).toBe("Strange Professional Killstreak Australium Rocket Launcher");
		expect(
			specDisplayName({ defindex: 228, quality: "unique" }, "The Black Box")
		).toBe("The Black Box");
		expect(
			specDisplayName({ defindex: 228, quality: "vintage" }, "The Black Box")
		).toBe("Vintage Black Box");
	});

	test("browse queries read numbers and booleans from search parameters", () => {
		const query = listingBrowseSchema.parse({
			australium: "true",
			defindex: "378",
			killstreak: "3",
			page: "2",
		});
		expect(query).toEqual({
			australium: true,
			defindex: 378,
			killstreak: 3,
			page: 2,
		});
		expect(listingBrowseSchema.safeParse({ defindex: "abc" }).success).toBe(
			false
		);
		expect(listingBrowseSchema.safeParse({ unknown: "1" }).success).toBe(false);
	});
});

describe("the endpoint contract", () => {
	test("paths sit below /api/trading and fill their parameters", () => {
		expect(tradingApi.listings.bump.path).toBe(
			"/api/trading/listings/:id/bump"
		);
		expect(
			tradingPath(tradingApi.trader.path, { steamId: "76561198000000001" })
		).toBe("/api/trading/traders/76561198000000001");
		expect(() => tradingPath(tradingApi.listings.get.path)).toThrow(
			"Missing path parameter id"
		);
		expect(tradingApi.listings.create.status).toBe(201);
		expect(tradingApi.listings.browse.status).toBe(200);
	});
});
