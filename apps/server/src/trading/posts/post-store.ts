// Rules every trading post follows, listings and classifieds alike: loading
// with visibility and ownership, the live-post cap, closing, bumping with a
// cooldown, and paged queries. Both kinds live in one collection (the Post
// base model), so these work on either kind.

import {
	BUMP_COOLDOWN_MS,
	type BumpResult,
	LIVE_STATUSES,
	type PostKind,
} from "@party.tf/api-client/trading/posts";
import {
	type Page,
	type PageQuery,
	pageWindow,
} from "@party.tf/api-client/trading/query";
import { asFilter, type FieldFilter } from "@party.tf/db/models/trading/filter";
import { Post, type PostDoc } from "@party.tf/db/models/trading/post.model";
import { HTTPException } from "hono/http-exception";

import { assertOwner, type SignedInUser } from "../../security/guards";
import { notFound, TradingError } from "../http";

export const POST_NAMES: Readonly<Record<PostKind, string>> = {
	classified: "Order",
	listing: "Listing",
};

/** Status filter for posts that are open or bumped. */
export const LIVE_FILTER = { $in: [...LIVE_STATUSES] };

export function isLive(post: PostDoc): boolean {
	return LIVE_STATUSES.includes(post.status);
}

async function findPost<T extends PostDoc>(
	kind: PostKind,
	id: string
): Promise<T> {
	const post = await Post.findOne(
		asFilter<PostDoc>({ _id: id, kind })
	).lean<T>();
	if (!post) {
		throw notFound(POST_NAMES[kind]);
	}
	return post;
}

/** assertOwner as a yes or no, for reads that answer 404 rather than 403. */
function isOwner(post: PostDoc, userId: string): boolean {
	try {
		assertOwner(post, userId); // SECURITY PASS: hidden posts are owner-only, 404 for others
		return true;
	} catch (error) {
		if (error instanceof HTTPException && error.status === 403) {
			return false;
		}
		throw error;
	}
}

/**
 * A post `viewer` may read. Hidden posts are only shown to their owner; to
 * everyone else they do not exist (404), so a hidden post does not leak.
 */
export async function loadVisiblePost<T extends PostDoc>(
	kind: PostKind,
	id: string,
	viewer: SignedInUser | null
): Promise<T> {
	const post = await findPost<T>(kind, id);
	if (post.hidden && !(viewer && isOwner(post, viewer.userId))) {
		throw notFound(POST_NAMES[kind]);
	}
	return post;
}

/** A post `userId` owns, for a write; 404 when missing, 403 when not theirs. */
export async function loadOwnPost<T extends PostDoc>(
	kind: PostKind,
	id: string,
	userId: string
): Promise<T> {
	const post = await findPost<T>(kind, id);
	assertOwner(post, userId); // SECURITY PASS: every write to a post goes through this check
	return post;
}

export function closedError(kind: PostKind): TradingError {
	return new TradingError(`This ${POST_NAMES[kind].toLowerCase()} is closed`, {
		code: "conflict",
		status: 409,
	});
}

/** Edits, bumps and closing need a live post. */
export function assertLive(post: PostDoc): void {
	if (!isLive(post)) {
		throw closedError(post.kind);
	}
}

/** Refuses a new post when the owner already has `max` live posts of the kind. */
export async function assertUnderLiveCap(
	kind: PostKind,
	ownerId: string,
	max: number
): Promise<void> {
	const live = await Post.countDocuments(
		asFilter<PostDoc>({ kind, ownerId, status: LIVE_FILTER })
	);
	if (live >= max) {
		throw new TradingError(
			`You have ${live} live ${kind === "listing" ? "listings" : "orders"}; close one before posting another (limit ${max})`,
			{ code: "limit_reached", status: 409 }
		);
	}
}

export async function closePost(post: PostDoc, now: Date): Promise<void> {
	assertLive(post);
	await Post.updateOne(asFilter<PostDoc>({ _id: post._id }), {
		$set: { closedAt: now, status: "closed" },
	});
}

function cooldownError(nextBumpAt: Date): TradingError {
	return new TradingError(
		"This post was bumped recently; it can be bumped again later",
		{ code: "bump_cooldown", retryAt: nextBumpAt, status: 429 }
	);
}

/**
 * Moves a live post back to the top, at most once per BUMP_COOLDOWN_MS.
 * `verify` runs once the cooldown has passed (it may ask Steam, so it does
 * not run for bumps that are refused anyway). The update only applies while
 * bumpedAt is unchanged, so two bumps sent at once cannot both pass.
 */
export async function bumpPost(
	post: PostDoc,
	now: Date,
	verify: () => Promise<void>
): Promise<BumpResult> {
	assertLive(post);
	if (post.hidden) {
		throw new TradingError("A moderator hid this post; it cannot be bumped", {
			code: "conflict",
			status: 409,
		});
	}
	const nextAllowed = new Date(post.bumpedAt.getTime() + BUMP_COOLDOWN_MS);
	if (now < nextAllowed) {
		throw cooldownError(nextAllowed);
	}
	await verify();
	const result = await Post.updateOne(
		asFilter<PostDoc>({
			_id: post._id,
			bumpedAt: post.bumpedAt,
			status: LIVE_FILTER,
		}),
		{ $set: { bumpedAt: now, status: "bumped" } }
	);
	if (result.modifiedCount === 0) {
		throw cooldownError(new Date(now.getTime() + BUMP_COOLDOWN_MS));
	}
	return {
		bumpedAt: now.toISOString(),
		nextBumpAt: new Date(now.getTime() + BUMP_COOLDOWN_MS).toISOString(),
	};
}

/** The status filter of a browse query's state (live by default). */
export function stateFilter(state: "live" | "closed" | undefined): FieldFilter {
	return { status: state === "closed" ? "closed" : LIVE_FILTER };
}

/**
 * A Mongo sort in text form ("-bumpedAt -_id"). Text keeps the order of the
 * sort keys, which an object literal would lose to the key-sorting formatter.
 */
export type PostSort = string;

/** Newest bump first; the id breaks ties so pages never overlap. */
export const NEWEST_FIRST: PostSort = "-bumpedAt -_id";

/** Up to `limit` posts of a kind in `sort` order, skipping `skip`. */
export function findPosts<T extends PostDoc>(
	kind: PostKind,
	filter: FieldFilter,
	{
		limit,
		skip = 0,
		sort = NEWEST_FIRST,
	}: { limit: number; skip?: number; sort?: PostSort }
): Promise<T[]> {
	return Post.find(asFilter<PostDoc>({ ...filter, kind }))
		.sort(sort)
		.skip(skip)
		.limit(limit)
		.lean<T[]>()
		.exec();
}

/** One page of posts of a kind, newest bump first. */
export async function findPage<T extends PostDoc>(
	kind: PostKind,
	filter: FieldFilter,
	query: PageQuery
): Promise<Page<T>> {
	const { page, pageSize, skip } = pageWindow(query);
	const [items, total] = await Promise.all([
		findPosts<T>(kind, filter, { limit: pageSize, skip }),
		Post.countDocuments(asFilter<PostDoc>({ ...filter, kind })),
	]);
	return { items, page, pageSize, total };
}
