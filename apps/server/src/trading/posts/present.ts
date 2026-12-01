// Turns stored posts into the API's Post fields, with each owner's public
// face (name and avatar from the site user, Steam id from the post), loaded
// once for a whole batch of posts.

import type { Post, Trader } from "@party.tf/api-client/trading/posts";
import { User } from "@party.tf/db/models/auth.model";
import type { PostDoc } from "@party.tf/db/models/trading/post.model";

/** Shown for posts whose site user no longer exists. */
const FORMER_TRADER_NAME = "Former trader";

export type Traders = ReadonlyMap<string, Pick<Trader, "image" | "name">>;

interface UserId {
	toString: () => string;
}

/** Names and avatars of these site users, in one query. */
export async function loadFaces(userIds: readonly UserId[]): Promise<Traders> {
	const ids = [...new Set(userIds.map((id) => id.toString()))];
	if (ids.length === 0) {
		return new Map();
	}
	const users = await User.find(
		{ _id: { $in: ids } },
		{ image: 1, name: 1 }
	).lean<{ _id: UserId; image?: string | null; name: string }[]>();
	return new Map(
		users.map((user) => [
			user._id.toString(),
			{ image: user.image ?? null, name: user.name },
		])
	);
}

/** Names and avatars of the owners of these posts, in one query. */
export function loadTraders(posts: readonly PostDoc[]): Promise<Traders> {
	return loadFaces(posts.map((post) => post.ownerId));
}

/** A site user's public face, with the Steam id stored on their post. */
export function traderSummary(
	userId: UserId,
	steamId: string,
	traders: Traders
): Trader {
	const id = userId.toString();
	const face = traders.get(id);
	return {
		id,
		image: face?.image ?? null,
		name: face?.name ?? FORMER_TRADER_NAME,
		steamId,
	};
}

export function presentTrader(post: PostDoc, traders: Traders): Trader {
	return traderSummary(post.ownerId, post.ownerSteamId, traders);
}

/** What presenting a batch of posts needs, loaded once for the batch. */
export interface PostContext {
	traders: Traders;
}

export type PostPresenter<T extends PostDoc, R> = (
	post: T,
	context: PostContext
) => R;

/** The owners' faces of these posts, in one query. */
export async function loadPostContext(
	posts: readonly PostDoc[]
): Promise<PostContext> {
	return { traders: await loadTraders(posts) };
}

/** The fields every post has in API responses. */
export function presentPost(post: PostDoc, context: PostContext): Post {
	return {
		bumpedAt: post.bumpedAt.toISOString(),
		closedAt: post.closedAt?.toISOString() ?? null,
		createdAt: post.createdAt.toISOString(),
		hidden: post.hidden,
		hiddenReason: post.hidden ? post.hiddenReason : null,
		id: post._id.toString(),
		note: post.note,
		owner: presentTrader(post, context.traders),
		status: post.status,
	};
}

/** Presents a page of posts with one lookup of each kind for all of them. */
export async function presentAll<T extends PostDoc, R>(
	posts: readonly T[],
	present: PostPresenter<T, R>
): Promise<R[]> {
	const context = await loadPostContext(posts);
	return posts.map((post) => present(post, context));
}

/** Presents a single post. */
export async function presentOne<T extends PostDoc, R>(
	post: T,
	present: PostPresenter<T, R>
): Promise<R> {
	return present(post, await loadPostContext([post]));
}
