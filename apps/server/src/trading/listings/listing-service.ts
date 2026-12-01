// Outpost-style trade listings: haves verified against the owner's Steam
// backpack by asset id, wants checked against the item catalog.

import type { OwnedItem } from "@party.tf/api-client/trading/items";
import {
	type ListingBrowse,
	type ListingInput,
	type ListingUpdate,
	MAX_LIVE_LISTINGS,
	type Want,
	type WantInput,
} from "@party.tf/api-client/trading/listing";
import { asFilter, type FieldFilter } from "@party.tf/db/models/trading/filter";
import {
	type ListingDoc,
	Listing as ListingModel,
} from "@party.tf/db/models/trading/listing.model";

import type { SteamUser } from "../../security/guards";
import type { Catalog } from "../catalog/catalog";
import type { TradingDeps } from "../context";
import { TradingError } from "../http";
import { describeSpec } from "../items/describe";
import {
	acceptsFilter,
	pickItemFilter,
	satisfiesFilter,
} from "../items/spec-query";
import { assertOwnOfferLink } from "../posts/offer-link";
import {
	assertLive,
	assertUnderLiveCap,
	closedError,
	LIVE_FILTER,
	stateFilter,
} from "../posts/post-store";

function resolveWants(catalog: Catalog, wants: readonly WantInput[]): Want[] {
	return wants.map((want, index) =>
		want.kind === "item"
			? {
					item: describeSpec(catalog, want.spec, `wants.${index}.spec`),
					kind: "item",
				}
			: want
	);
}

/**
 * The owner's items for these asset ids, each tradable and in no other live
 * listing of theirs.
 */
async function resolveHaves(
	deps: TradingDeps,
	owner: SteamUser,
	assetIds: readonly string[],
	exceptListingId?: string
): Promise<OwnedItem[]> {
	const items = await deps.inventory.ownedItems(owner.steamId, assetIds);
	const clash = await ListingModel.findOne(
		asFilter<ListingDoc>({
			"haves.assetId": { $in: assetIds },
			ownerId: owner.userId,
			status: LIVE_FILTER,
			...(exceptListingId ? { _id: { $ne: exceptListingId } } : {}),
		})
	).lean<ListingDoc>();
	if (clash) {
		const listed = clash.haves.find((have) => assetIds.includes(have.assetId));
		throw new TradingError(
			`${listed?.name ?? "An item"} is already in your listing ${clash._id.toString()}`,
			{ code: "conflict", status: 409 }
		);
	}
	return items;
}

export async function createListing(
	deps: TradingDeps,
	owner: SteamUser,
	input: ListingInput
): Promise<ListingDoc> {
	assertOwnOfferLink(input.tradeOfferUrl, owner.steamId);
	const wants = resolveWants(deps.catalog, input.wants);
	await assertUnderLiveCap("listing", owner.userId, MAX_LIVE_LISTINGS);
	const haves = await resolveHaves(deps, owner, input.haves);
	const created = await ListingModel.create({
		bumpedAt: deps.now(),
		haves,
		note: input.note ?? "",
		ownerId: owner.userId,
		ownerSteamId: owner.steamId,
		tradeOfferUrl: input.tradeOfferUrl,
		wants,
	});
	return created.toObject<ListingDoc>();
}

/** Applies an owner's edit to a live listing they own (loaded by the route). */
export async function updateListing(
	deps: TradingDeps,
	owner: SteamUser,
	listing: ListingDoc,
	update: ListingUpdate
): Promise<ListingDoc> {
	assertLive(listing);
	const changes: Partial<
		Pick<ListingDoc, "haves" | "note" | "tradeOfferUrl" | "wants">
	> = {};
	if (update.tradeOfferUrl !== undefined) {
		assertOwnOfferLink(update.tradeOfferUrl, owner.steamId);
		changes.tradeOfferUrl = update.tradeOfferUrl;
	}
	if (update.wants !== undefined) {
		changes.wants = resolveWants(deps.catalog, update.wants);
	}
	if (update.note !== undefined) {
		changes.note = update.note;
	}
	if (update.haves !== undefined) {
		changes.haves = await resolveHaves(
			deps,
			owner,
			update.haves,
			listing._id.toString()
		);
	}
	const updated = await ListingModel.findOneAndUpdate(
		asFilter<ListingDoc>({ _id: listing._id, status: LIVE_FILTER }),
		{ $set: changes },
		{ returnDocument: "after" }
	).lean<ListingDoc>();
	if (!updated) {
		// Closed between the load and this update.
		throw closedError("listing");
	}
	return updated;
}

/** Before a bump, the listed items must still be in the owner's backpack. */
export async function verifyHavesStillOwned(
	deps: TradingDeps,
	listing: ListingDoc
): Promise<void> {
	await deps.inventory.ownedItems(
		listing.ownerSteamId,
		listing.haves.map((have) => have.assetId)
	);
}

/**
 * The browse filter. side=have finds listings with a have that satisfies the
 * item filter; side=want finds listings with an item want the filtered item
 * would satisfy (attributes the filter leaves out match any want).
 */
export function listingBrowseFilter(query: ListingBrowse): FieldFilter {
	const filter: FieldFilter = { ...stateFilter(query.state), hidden: false };
	if (query.ownerId) {
		filter.ownerId = query.ownerId;
	}
	const item = pickItemFilter(query);
	if (Object.keys(item).length > 0) {
		if (query.side === "want") {
			filter.wants = {
				$elemMatch: { kind: "item", ...acceptsFilter("item", item, "any") },
			};
		} else {
			filter.haves = { $elemMatch: satisfiesFilter("", item) };
		}
	}
	return filter;
}
