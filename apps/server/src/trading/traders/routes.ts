// /api/trading/traders/:steamId: the head of a trader's page. Their posts
// come from the listing and classifieds browse routes with ownerId. Public.

import type { PostKind, TraderPage } from "@party.tf/api-client/trading/posts";
import { steamId64Schema } from "@party.tf/api-client/trading/steam";
import { asFilter } from "@party.tf/db/models/trading/filter";
import { Post, type PostDoc } from "@party.tf/db/models/trading/post.model";
import { Hono } from "hono";

import { notFound, parseParam } from "../http";
import { LIVE_FILTER } from "../posts/post-store";
import { loadTraders, presentTrader } from "../posts/present";

function countLive(post: PostDoc, kind: PostKind): Promise<number> {
	return Post.countDocuments(
		asFilter<PostDoc>({
			hidden: false,
			kind,
			ownerId: post.ownerId,
			status: LIVE_FILTER,
		})
	);
}

export function traderRoutes(): Hono {
	const app = new Hono();

	app.get("/:steamId", async (c) => {
		const steamId = parseParam(c, "steamId", steamId64Schema);
		// A trader is known to the board through their posts.
		const latest = await Post.findOne(
			asFilter<PostDoc>({ hidden: false, ownerSteamId: steamId })
		)
			.sort("-bumpedAt")
			.lean<PostDoc>();
		if (!latest) {
			throw notFound("Trader");
		}
		const [liveListings, liveClassifieds, traders] = await Promise.all([
			countLive(latest, "listing"),
			countLive(latest, "classified"),
			loadTraders([latest]),
		]);
		const page: TraderPage = {
			liveClassifieds,
			liveListings,
			trader: presentTrader(latest, traders),
		};
		return c.json(page);
	});

	return app;
}
