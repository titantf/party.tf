// Reports on posts and the moderator's decision on them: hide a post (it
// leaves every public view) or keep it. Either decision resolves the post's
// open reports.

import type {
	PostKind,
	Report,
	ReportInput,
	ReportQuery,
	VisibilityInput,
	VisibilityResult,
} from "@party.tf/api-client/trading/posts";
import { type Page, pageWindow } from "@party.tf/api-client/trading/query";
import { isDuplicateKeyError } from "@party.tf/db/errors";
import { asFilter } from "@party.tf/db/models/trading/filter";
import { Post, type PostDoc } from "@party.tf/db/models/trading/post.model";
import {
	type ReportDoc,
	Report as ReportModel,
} from "@party.tf/db/models/trading/report.model";
import type { SignedInUser } from "../../security/guards";
import { notFound, TradingError } from "../http";
import { loadVisiblePost, POST_NAMES } from "../posts/post-store";

export function presentReport(report: ReportDoc): Report {
	return {
		createdAt: report.createdAt.toISOString(),
		details: report.details,
		id: report._id.toString(),
		reason: report.reason,
		reporterId: report.reporterId.toString(),
		state: report.state,
		targetId: report.targetId.toString(),
		targetKind: report.targetKind,
	};
}

/** Files a report on a post the reporter can see; one report per user and post. */
export async function reportPost(
	kind: PostKind,
	id: string,
	reporter: SignedInUser,
	input: ReportInput
): Promise<ReportDoc> {
	const post = await loadVisiblePost<PostDoc>(kind, id, reporter);
	if (post.ownerId.toString() === reporter.userId) {
		throw new TradingError("You cannot report your own post", {
			code: "validation",
			status: 400,
		});
	}
	try {
		const report = await ReportModel.create({
			details: input.details ?? "",
			reason: input.reason,
			reporterId: reporter.userId,
			targetId: post._id,
			targetKind: kind,
		});
		return report.toObject<ReportDoc>();
	} catch (error) {
		if (isDuplicateKeyError(error)) {
			throw new TradingError(
				`You already reported this ${POST_NAMES[kind].toLowerCase()}`,
				{ cause: error, code: "conflict", status: 409 }
			);
		}
		throw error;
	}
}

/** The moderation queue, newest first; open reports unless the query says otherwise. */
export async function listReports(query: ReportQuery): Promise<Page<Report>> {
	const { page, pageSize, skip } = pageWindow(query);
	const filter = asFilter<ReportDoc>({
		state: query.state ?? "open",
		...(query.targetKind ? { targetKind: query.targetKind } : {}),
	});
	const [reports, total] = await Promise.all([
		ReportModel.find(filter)
			.sort("-createdAt -_id")
			.skip(skip)
			.limit(pageSize)
			.lean<ReportDoc[]>(),
		ReportModel.countDocuments(filter),
	]);
	return { items: reports.map(presentReport), page, pageSize, total };
}

/** A moderator hides or restores any post and resolves its open reports. */
export async function setVisibility(
	id: string,
	moderator: SignedInUser,
	input: VisibilityInput,
	now: Date
): Promise<VisibilityResult> {
	const hiddenReason = input.hidden ? (input.reason ?? "") : null;
	const post = await Post.findOneAndUpdate(
		asFilter({ _id: id }),
		{
			$set: input.hidden
				? {
						hidden: true,
						hiddenAt: now,
						hiddenBy: moderator.userId,
						hiddenReason,
					}
				: { hidden: false, hiddenAt: null, hiddenBy: null, hiddenReason: null },
		},
		{ returnDocument: "after" }
	).lean<PostDoc>();
	if (!post) {
		throw notFound("Post");
	}
	const resolved = await ReportModel.updateMany(
		asFilter<ReportDoc>({ state: "open", targetId: post._id }),
		{
			$set: {
				resolvedAt: now,
				resolvedBy: moderator.userId,
				state: input.hidden ? "hidden" : "kept",
			},
		}
	);
	return {
		hidden: post.hidden,
		hiddenReason: post.hiddenReason,
		id: post._id.toString(),
		resolvedReports: resolved.modifiedCount,
	};
}
