// Turns stored listings into the API's trade rows: the post fields, haves
// and wants.

import type { Listing } from "@party.tf/api-client/trading/listing";
import type { ListingDoc } from "@party.tf/db/models/trading/listing.model";

import { type PostContext, presentPost } from "../posts/present";

export function presentListing(
	listing: ListingDoc,
	context: PostContext
): Listing {
	return {
		...presentPost(listing, context),
		haves: listing.haves,
		tradeOfferUrl: listing.tradeOfferUrl,
		wants: listing.wants,
	};
}
