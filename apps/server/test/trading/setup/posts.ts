// Test helpers that put posts on the board through the API, as a trader with
// a fake Steam backpack.

import { tradingApi } from "@party.tf/api-client/trading";
import type { ListingInput } from "@party.tf/api-client/trading/listing";
import type { Price } from "@party.tf/api-client/trading/price";

import { actAs, offerLink, ok, type TestApp, type TestTrader } from "./app";

/** A listing input with sensible wants; fields can be overridden. */
export function listingInput(
	trader: TestTrader,
	haves: string[],
	overrides: Partial<ListingInput> = {}
): ListingInput {
	return {
		haves,
		note: "Quick trades, add me",
		tradeOfferUrl: offerLink(trader),
		wants: [
			{ kind: "item", spec: { australium: true, defindex: 205 } },
			{ kind: "currency", price: { keys: 50, scrap: 0 } },
			{ kind: "offers", text: "any unusual" },
		],
		...overrides,
	};
}

/** Posts a listing as `trader`, failing the test unless it is created. */
export async function postListing(
	t: TestApp,
	trader: TestTrader,
	haves: string[],
	overrides: Partial<ListingInput> = {}
) {
	actAs(trader);
	return ok(
		await t.call(tradingApi.listings.create, {
			body: listingInput(trader, haves, overrides),
		})
	);
}

/** Posts a buy order for `spec` as `trader`. */
export async function postBuyOrder(
	t: TestApp,
	trader: TestTrader,
	spec: { defindex: number } & Record<string, unknown>,
	price: Price
) {
	actAs(trader);
	return ok(
		await t.call(tradingApi.classifieds.create, {
			body: { intent: "buy", price, spec },
		})
	);
}

/** Posts a sell order for an asset in the trader's fake backpack. */
export async function postSellOrder(
	t: TestApp,
	trader: TestTrader,
	assetId: string,
	price: Price
) {
	actAs(trader);
	return ok(
		await t.call(tradingApi.classifieds.create, {
			body: { assetId, intent: "sell", price },
		})
	);
}
