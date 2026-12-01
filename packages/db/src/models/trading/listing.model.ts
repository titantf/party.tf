import type { OwnedItem } from "@party.tf/api-client/trading/items";
import { WANT_KINDS, type Want } from "@party.tf/api-client/trading/listing";
import mongoose from "mongoose";
import { indexKeys } from "./index-keys";
import {
	describedItemSchema,
	ownedItemSchema,
	priceSchema,
} from "./item.schema";
import { Post, type PostDoc } from "./post.model";

const { Schema } = mongoose;

export interface ListingDoc extends PostDoc {
	haves: OwnedItem[];
	kind: "listing";
	tradeOfferUrl: string;
	wants: Want[];
}

/** One sub-document for the three kinds of want; `kind` says which fields are set. */
const wantSchema = new Schema<Want>(
	{
		item: { type: describedItemSchema },
		kind: { enum: WANT_KINDS, required: true, type: String },
		price: { type: priceSchema },
		text: { type: String },
	},
	{ _id: false }
);

const listingSchema = new Schema<ListingDoc>({
	haves: { required: true, type: [ownedItemSchema] },
	tradeOfferUrl: { required: true, type: String },
	wants: { required: true, type: [wantSchema] },
});
listingSchema.index(indexKeys(["haves.spec.defindex", 1], ["bumpedAt", -1]));
listingSchema.index(
	indexKeys(["wants.item.spec.defindex", 1], ["bumpedAt", -1])
);
// The check that an item is in at most one live listing of its owner.
listingSchema.index(indexKeys(["haves.assetId", 1], ["status", 1]));

/** Outpost-style listings: haves from the owner's backpack for wants. */
export const Listing = Post.discriminator<ListingDoc>("listing", listingSchema);
