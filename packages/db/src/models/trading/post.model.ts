// The base model of both kinds of trading post (listings and classifieds
// orders): owner, status, bumping and moderation. Listings and classifieds are
// discriminators of it in one collection, so bumping, closing, reports and
// moderation work on any post by id.

import {
	POST_KINDS,
	POST_STATUSES,
	type PostKind,
	type PostStatus,
} from "@party.tf/api-client/trading/posts";
import mongoose, { type Types } from "mongoose";

import { indexKeys } from "./index-keys";

const { Schema, model } = mongoose;
const { ObjectId } = Schema.Types;

export interface PostDoc {
	_id: Types.ObjectId;
	bumpedAt: Date;
	closedAt: Date | null;
	createdAt: Date;
	hidden: boolean;
	hiddenAt: Date | null;
	hiddenBy: Types.ObjectId | null;
	hiddenReason: string | null;
	kind: PostKind;
	note: string;
	ownerId: Types.ObjectId;
	/** Taken from the signed-in user's linked Steam account, never from the client. */
	ownerSteamId: string;
	status: PostStatus;
	updatedAt: Date;
}

const postSchema = new Schema<PostDoc>(
	{
		bumpedAt: { required: true, type: Date },
		closedAt: { default: null, type: Date },
		hidden: { default: false, required: true, type: Boolean },
		hiddenAt: { default: null, type: Date },
		hiddenBy: { default: null, ref: "User", type: ObjectId },
		hiddenReason: { default: null, type: String },
		kind: { enum: POST_KINDS, required: true, type: String },
		note: { default: "", type: String },
		ownerId: { ref: "User", required: true, type: ObjectId },
		ownerSteamId: { required: true, type: String },
		status: {
			default: "open",
			enum: POST_STATUSES,
			required: true,
			type: String,
		},
	},
	{ collection: "trading_post", discriminatorKey: "kind", timestamps: true }
);
// Browsing: newest bump first among live, visible posts of one kind.
postSchema.index(
	indexKeys(["kind", 1], ["status", 1], ["hidden", 1], ["bumpedAt", -1])
);
// A trader's own posts, the live-post cap and the trader page.
postSchema.index(
	indexKeys(["ownerId", 1], ["kind", 1], ["status", 1], ["bumpedAt", -1])
);
postSchema.index(indexKeys(["ownerSteamId", 1], ["bumpedAt", -1]));

export const Post = model<PostDoc>("TradingPost", postSchema);
