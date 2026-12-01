// What listings and classifieds orders have in common: owner, status,
// bumping, moderation and reports. Both kinds are "posts" on the board.

import { z } from "zod";

import { itemFilterSchema } from "./item-spec";
import { pageQuerySchema, searchParamsSchema } from "./query";
import { steamId64Schema } from "./steam";

export const objectIdSchema = z
	.string()
	.regex(/^[a-f\d]{24}$/i, "Not a valid id");

export const POST_KINDS = ["listing", "classified"] as const;
export const postKindSchema = z.enum(POST_KINDS);
export type PostKind = z.infer<typeof postKindSchema>;

/** open and bumped posts are live; bumping moves a post back to the top. */
export const POST_STATUSES = ["open", "bumped", "closed"] as const;
export const postStatusSchema = z.enum(POST_STATUSES);
export type PostStatus = z.infer<typeof postStatusSchema>;
export const LIVE_STATUSES: readonly PostStatus[] = ["open", "bumped"];

/** A post can be bumped once per this period. */
export const BUMP_COOLDOWN_MS = 30 * 60 * 1000;

export const MAX_NOTE_LENGTH = 1000;
export const noteSchema = z.string().trim().max(MAX_NOTE_LENGTH);

/** The public face of a trader: the site user and their Steam account. */
export const traderSchema = z.object({
	id: objectIdSchema,
	image: z.string().nullable(),
	name: z.string(),
	steamId: steamId64Schema,
});
export type Trader = z.infer<typeof traderSchema>;

/** The head of a trader's page; their posts come from the browse endpoints with ownerId. */
export const traderPageSchema = z.object({
	liveClassifieds: z.number().int(),
	liveListings: z.number().int(),
	trader: traderSchema,
});
export type TraderPage = z.infer<typeof traderPageSchema>;

/** Fields every post carries in API responses. Dates are ISO strings. */
export const postSchema = z.object({
	bumpedAt: z.iso.datetime(),
	closedAt: z.iso.datetime().nullable(),
	createdAt: z.iso.datetime(),
	/**
	 * Public views never return hidden posts, so this is only ever true in the
	 * owner's own view ("mine"), together with the moderator's reason.
	 */
	hidden: z.boolean(),
	hiddenReason: z.string().nullable(),
	id: objectIdSchema,
	note: z.string(),
	owner: traderSchema,
	status: postStatusSchema,
});
export type Post = z.infer<typeof postSchema>;

/** Filters shared by the listing and classifieds browse endpoints. */
export const postBrowseShape = {
	...itemFilterSchema.shape,
	...pageQuerySchema.shape,
	ownerId: objectIdSchema.optional(),
	/** live (default) is open and bumped; closed shows finished posts. */
	state: z.enum(["live", "closed"]).optional(),
};

/** A trader's own posts: every state, hidden ones included. */
export const minePostsSchema = searchParamsSchema({
	...pageQuerySchema.shape,
	state: z.enum(["live", "closed"]).optional(),
});
export type MinePosts = z.infer<typeof minePostsSchema>;

export const bumpResultSchema = z.object({
	bumpedAt: z.iso.datetime(),
	nextBumpAt: z.iso.datetime(),
});
export type BumpResult = z.infer<typeof bumpResultSchema>;

export const REPORT_REASONS = [
	"scam",
	"real-money",
	"offensive",
	"spam",
	"wrong-item",
	"other",
] as const;
export const MAX_REPORT_DETAILS = 500;

export const reportInputSchema = z.strictObject({
	details: z.string().trim().max(MAX_REPORT_DETAILS).optional(),
	reason: z.enum(REPORT_REASONS),
});
export type ReportInput = z.infer<typeof reportInputSchema>;

export const REPORT_STATES = ["open", "hidden", "kept"] as const;

export const reportSchema = z.object({
	createdAt: z.iso.datetime(),
	details: z.string(),
	id: objectIdSchema,
	reason: z.enum(REPORT_REASONS),
	reporterId: objectIdSchema,
	state: z.enum(REPORT_STATES),
	targetId: objectIdSchema,
	targetKind: postKindSchema,
});
export type Report = z.infer<typeof reportSchema>;

/** The moderation queue's filters; open reports by default. */
export const reportQuerySchema = searchParamsSchema({
	...pageQuerySchema.shape,
	state: z.enum(REPORT_STATES).optional(),
	targetKind: postKindSchema.optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;

/** A moderator hides or restores a post; open reports on it are resolved. */
export const visibilityInputSchema = z.strictObject({
	hidden: z.boolean(),
	reason: z.string().trim().max(300).optional(),
});
export type VisibilityInput = z.infer<typeof visibilityInputSchema>;

export const visibilityResultSchema = z.object({
	hidden: z.boolean(),
	hiddenReason: z.string().nullable(),
	id: objectIdSchema,
	/** Open reports on the post that this decision resolved. */
	resolvedReports: z.number().int(),
});
export type VisibilityResult = z.infer<typeof visibilityResultSchema>;
