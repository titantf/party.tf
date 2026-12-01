import type { OwnedItem } from "@party.tf/api-client/trading/items";
import mongoose, { type Types } from "mongoose";

import { ownedItemSchema } from "./item.schema";

const { Schema, model } = mongoose;

/** A cached import of one Steam backpack. MongoDB drops it at expiresAt. */
export interface InventorySnapshotDoc {
	_id: Types.ObjectId;
	expiresAt: Date;
	fetchedAt: Date;
	items: OwnedItem[];
	steamId: string;
	totalAssets: number;
}

const inventorySnapshotSchema = new Schema<InventorySnapshotDoc>(
	{
		expiresAt: { required: true, type: Date },
		fetchedAt: { required: true, type: Date },
		items: { required: true, type: [ownedItemSchema] },
		steamId: { required: true, type: String, unique: true },
		totalAssets: { required: true, type: Number },
	},
	{ collection: "trading_inventory" }
);
inventorySnapshotSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const InventorySnapshot = model<InventorySnapshotDoc>(
	"TradingInventorySnapshot",
	inventorySnapshotSchema
);
