// backpack.tf-style classifieds: buy orders name an item by spec, sell orders
// point at an asset in the owner's backpack, both priced in keys and metal.
// A buy order meets a sell order when the sold item satisfies the buy spec
// and the bid covers the ask in keys and in metal.

import {
	type Classified,
	type ClassifiedBrowse,
	type ClassifiedInput,
	type ClassifiedUpdate,
	MAX_LIVE_CLASSIFIEDS,
	ORDER_BOOK_DEPTH,
} from "@party.tf/api-client/trading/classified";
import type { ItemSpec } from "@party.tf/api-client/trading/item-spec";
import type { DescribedItem } from "@party.tf/api-client/trading/items";
import type { Price } from "@party.tf/api-client/trading/price";
import {
	type ClassifiedDoc,
	Classified as ClassifiedModel,
} from "@party.tf/db/models/trading/classified.model";

import { asFilter, type FieldFilter } from "@party.tf/db/models/trading/filter";

import type { SteamUser } from "../../security/guards";
import type { TradingDeps } from "../context";
import { TradingError } from "../http";
import { describeSpec } from "../items/describe";
import {
	acceptsFilter,
	pickItemFilter,
	satisfiesFilter,
	type UnsetAttributes,
} from "../items/spec-query";
import { assertOwnOfferLink } from "../posts/offer-link";
import {
	assertLive,
	assertUnderLiveCap,
	closedError,
	findPosts,
	LIVE_FILTER,
	type PostSort,
	stateFilter,
} from "../posts/post-store";
import { type PostContext, presentPost } from "../posts/present";

/** Lowest asks first; at one price, the oldest order first. */
const ASKS_FIRST: PostSort = "price.keys price.scrap bumpedAt";
/** Highest bids first; at one price, the oldest order first. */
const BIDS_FIRST: PostSort = "-price.keys -price.scrap bumpedAt";

export function presentClassified(
	order: ClassifiedDoc,
	context: PostContext
): Classified {
	return {
		...presentPost(order, context),
		assetId: order.assetId,
		intent: order.intent,
		item: order.item,
		price: order.price,
		tradeOfferUrl: order.tradeOfferUrl,
	};
}

/** The owner's tradable item for a sell order, not on sale in another live order. */
async function resolveSellItem(
	deps: TradingDeps,
	owner: SteamUser,
	assetId: string
): Promise<DescribedItem> {
	const [owned] = await deps.inventory.ownedItems(owner.steamId, [assetId]);
	if (!owned) {
		throw new TradingError(`Asset ${assetId} is not in your Steam backpack`, {
			code: "item_unavailable",
			status: 409,
		});
	}
	const onSale = await ClassifiedModel.exists(
		asFilter<ClassifiedDoc>({
			assetId,
			intent: "sell",
			ownerId: owner.userId,
			status: LIVE_FILTER,
		})
	);
	if (onSale) {
		throw new TradingError(`${owned.name} already has a live sell order`, {
			code: "conflict",
			status: 409,
		});
	}
	return {
		classes: owned.classes,
		iconUrl: owned.iconUrl,
		name: owned.name,
		spec: owned.spec,
	};
}

export async function createClassified(
	deps: TradingDeps,
	owner: SteamUser,
	input: ClassifiedInput
): Promise<ClassifiedDoc> {
	if (input.tradeOfferUrl !== undefined) {
		assertOwnOfferLink(input.tradeOfferUrl, owner.steamId);
	}
	await assertUnderLiveCap("classified", owner.userId, MAX_LIVE_CLASSIFIEDS);
	const item =
		input.intent === "buy"
			? describeSpec(deps.catalog, input.spec)
			: await resolveSellItem(deps, owner, input.assetId);
	const created = await ClassifiedModel.create({
		assetId: input.intent === "sell" ? input.assetId : null,
		bumpedAt: deps.now(),
		intent: input.intent,
		item,
		note: input.note ?? "",
		ownerId: owner.userId,
		ownerSteamId: owner.steamId,
		price: input.price,
		tradeOfferUrl: input.tradeOfferUrl ?? null,
	});
	return created.toObject<ClassifiedDoc>();
}

/** Applies an owner's edit to a live order they own (loaded by the route). */
export async function updateClassified(
	owner: SteamUser,
	order: ClassifiedDoc,
	update: ClassifiedUpdate
): Promise<ClassifiedDoc> {
	assertLive(order);
	if (update.tradeOfferUrl !== undefined) {
		assertOwnOfferLink(update.tradeOfferUrl, owner.steamId);
	}
	const updated = await ClassifiedModel.findOneAndUpdate(
		asFilter<ClassifiedDoc>({ _id: order._id, status: LIVE_FILTER }),
		{ $set: update },
		{ returnDocument: "after" }
	).lean<ClassifiedDoc>();
	if (!updated) {
		throw closedError("classified");
	}
	return updated;
}

/** Before a sell order is bumped, its item must still be in the backpack. */
export async function verifySellItemStillOwned(
	deps: TradingDeps,
	order: ClassifiedDoc
): Promise<void> {
	if (order.intent === "sell" && order.assetId) {
		await deps.inventory.ownedItems(order.ownerSteamId, [order.assetId]);
	}
}

const visibleLive: FieldFilter = { hidden: false, status: LIVE_FILTER };

/** Live sell orders for items that satisfy `spec`, at or under `maxPrice`. */
function asksFor(spec: ItemSpec, maxPrice?: Price): FieldFilter {
	return {
		...visibleLive,
		...satisfiesFilter("item", spec),
		intent: "sell",
		...(maxPrice
			? {
					"price.keys": { $lte: maxPrice.keys },
					"price.scrap": { $lte: maxPrice.scrap },
				}
			: {}),
	};
}

/** Live buy orders `spec` would fill, at or over `minPrice`. */
function bidsFor(
	spec: ItemSpec,
	unset: UnsetAttributes,
	minPrice?: Price
): FieldFilter {
	return {
		...visibleLive,
		...acceptsFilter("item", spec, unset),
		intent: "buy",
		...(minPrice
			? {
					"price.keys": { $gte: minPrice.keys },
					"price.scrap": { $gte: minPrice.scrap },
				}
			: {}),
	};
}

/**
 * Live counter orders by other traders that `order` already meets, best
 * price first: for a buy order the sell orders it can afford, for a sell order
 * the buy orders that bid at least its ask.
 */
export function findMatches(order: ClassifiedDoc): Promise<ClassifiedDoc[]> {
	const others = { ownerId: { $ne: order.ownerId } };
	if (order.intent === "buy") {
		return findPosts<ClassifiedDoc>(
			"classified",
			{ ...asksFor(order.item.spec, order.price), ...others },
			{ limit: ORDER_BOOK_DEPTH, sort: ASKS_FIRST }
		);
	}
	return findPosts<ClassifiedDoc>(
		"classified",
		{ ...bidsFor(order.item.spec, "absent", order.price), ...others },
		{ limit: ORDER_BOOK_DEPTH, sort: BIDS_FIRST }
	);
}

/**
 * The order book of an item spec: sell orders for items that satisfy it, and
 * buy orders it would fill (a bid that leaves an attribute open counts for
 * every value of it).
 */
export async function orderBook(
	spec: ItemSpec
): Promise<{ buys: ClassifiedDoc[]; sells: ClassifiedDoc[] }> {
	const [buys, sells] = await Promise.all([
		findPosts<ClassifiedDoc>("classified", bidsFor(spec, "any"), {
			limit: ORDER_BOOK_DEPTH,
			sort: BIDS_FIRST,
		}),
		findPosts<ClassifiedDoc>("classified", asksFor(spec), {
			limit: ORDER_BOOK_DEPTH,
			sort: ASKS_FIRST,
		}),
	]);
	return { buys, sells };
}

/**
 * The browse filter: sell orders whose item satisfies the item filter and buy
 * orders the filtered item would fill.
 */
export function classifiedBrowseFilter(query: ClassifiedBrowse): FieldFilter {
	const filter: FieldFilter = { ...stateFilter(query.state), hidden: false };
	if (query.ownerId) {
		filter.ownerId = query.ownerId;
	}
	const item = pickItemFilter(query);
	const sells = { intent: "sell", ...satisfiesFilter("item", item) };
	const buys = { intent: "buy", ...acceptsFilter("item", item, "any") };
	if (query.intent === "sell") {
		Object.assign(filter, sells);
	} else if (query.intent === "buy") {
		Object.assign(filter, buys);
	} else {
		filter.$or = [sells, buys];
	}
	return filter;
}
