// Mongoose sub-schemas for the shared trading item model. The shapes are the
// types from @party.tf/api-client/trading, so a field cannot drift from the
// zod schema without a type error here.

import {
	type ItemSpec,
	KILLSTREAK_TIERS,
	QUALITIES,
	TF2_CLASSES,
} from "@party.tf/api-client/trading/item-spec";
import type {
	DescribedItem,
	OwnedItem,
} from "@party.tf/api-client/trading/items";
import type { Price } from "@party.tf/api-client/trading/price";
import mongoose from "mongoose";

const { Schema } = mongoose;

/** Attributes left out of a spec are left out of the document ("any"). */
export const itemSpecSchema = new Schema<ItemSpec>(
	{
		australium: { type: Boolean },
		craftable: { type: Boolean },
		craftNumber: { type: Number },
		defindex: { required: true, type: Number },
		effect: { type: Number },
		elevatedStrange: { type: Boolean },
		festivized: { type: Boolean },
		killstreak: { enum: KILLSTREAK_TIERS, type: Number },
		paint: { type: Number },
		quality: { enum: QUALITIES, type: String },
	},
	{ _id: false }
);

const describedItemFields = {
	classes: [{ enum: TF2_CLASSES, type: String }],
	iconUrl: { required: true, type: String },
	name: { required: true, type: String },
	spec: { required: true, type: itemSpecSchema },
};

export const describedItemSchema = new Schema<DescribedItem>(
	describedItemFields,
	{ _id: false }
);

export const ownedItemSchema = new Schema<OwnedItem>(
	{
		...describedItemFields,
		assetId: { required: true, type: String },
		tradable: { required: true, type: Boolean },
	},
	{ _id: false }
);

/** Keys and metal in scrap, both whole numbers (see api-client price.ts). */
export const priceSchema = new Schema<Price>(
	{
		keys: { min: 0, required: true, type: Number, validate: Number.isInteger },
		scrap: {
			min: 0,
			required: true,
			type: Number,
			validate: Number.isInteger,
		},
	},
	{ _id: false }
);
