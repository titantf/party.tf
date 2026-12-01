import {
	POST_KINDS,
	type PostKind,
	REPORT_REASONS,
	REPORT_STATES,
} from "@party.tf/api-client/trading/posts";
import mongoose, { type Types } from "mongoose";

import { indexKeys } from "./index-keys";

const { Schema, model } = mongoose;
const { ObjectId } = Schema.Types;

export interface ReportDoc {
	_id: Types.ObjectId;
	createdAt: Date;
	details: string;
	reason: (typeof REPORT_REASONS)[number];
	reporterId: Types.ObjectId;
	resolvedAt: Date | null;
	resolvedBy: Types.ObjectId | null;
	state: (typeof REPORT_STATES)[number];
	targetId: Types.ObjectId;
	targetKind: PostKind;
	updatedAt: Date;
}

const reportSchema = new Schema<ReportDoc>(
	{
		details: { default: "", type: String },
		reason: { enum: REPORT_REASONS, required: true, type: String },
		reporterId: { ref: "User", required: true, type: ObjectId },
		resolvedAt: { default: null, type: Date },
		resolvedBy: { default: null, ref: "User", type: ObjectId },
		state: {
			default: "open",
			enum: REPORT_STATES,
			required: true,
			type: String,
		},
		targetId: { required: true, type: ObjectId },
		targetKind: { enum: POST_KINDS, required: true, type: String },
	},
	{ collection: "trading_report", timestamps: true }
);
// One report per reporter and post.
reportSchema.index(indexKeys(["reporterId", 1], ["targetId", 1]), {
	unique: true,
});
// The moderation queue: newest first within a state.
reportSchema.index(indexKeys(["state", 1], ["createdAt", -1]));
// Resolving the open reports of one post.
reportSchema.index(indexKeys(["targetId", 1], ["state", 1]));

export const Report = model<ReportDoc>("TradingReport", reportSchema);
