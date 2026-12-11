import { INTENTS, type Intent } from "@party.tf/api-client/trading/classified";
import type { DescribedItem } from "@party.tf/api-client/trading/items";
import type { Price } from "@party.tf/api-client/trading/price";
import mongoose from "mongoose";
import { indexKeys } from "./index-keys";
import { describedItemSchema, priceSchema } from "./item.schema";
import { Post, type PostDoc } from "./post.model";

const { Schema } = mongoose;

export interface ClassifiedDoc extends PostDoc {
	/** The owned asset of a sell order; null for buy orders. */
	assetId: string | null;
	intent: Intent;
	item: DescribedItem;
	kind: "classified";
	price: Price;
	tradeOfferUrl: string | null;
}

const classifiedSchema = new Schema<ClassifiedDoc>({
	assetId: { default: null, type: String },
	intent: { enum: INTENTS, required: true, type: String },
	item: { required: true, type: describedItemSchema },
	price: { required: true, type: priceSchema },
	tradeOfferUrl: { default: null, type: String },
});
// The order book and matching read one item's live orders, cheapest or dearest first.
classifiedSchema.index(
	indexKeys(
		["item.spec.defindex", 1],
		["intent", 1],
		["status", 1],
		["price.keys", 1],
		["price.scrap", 1]
	)
);
// The check that an asset has at most one live sell order.
classifiedSchema.index(indexKeys(["assetId", 1], ["status", 1]));

/** backpack.tf-style buy and sell orders at a price in keys and metal. */
export const Classified = Post.discriminator<ClassifiedDoc>(
	"classified",
	classifiedSchema
);
