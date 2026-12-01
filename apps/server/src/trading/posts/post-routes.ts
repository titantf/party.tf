// The routes listings and classifieds share: a trader's own posts, reading
// one post, closing, bumping and reporting. Each kind registers its own
// routes first (fixed paths such as /book must come before /:id) and then
// adds these.

import {
	minePostsSchema,
	type PostKind,
	reportInputSchema,
} from "@party.tf/api-client/trading/posts";
import type { PostDoc } from "@party.tf/db/models/trading/post.model";
import type { Hono } from "hono";

import { optionalUser, requireUser } from "../../security/guards";
import type { TradingDeps } from "../context";
import { parseBody, parseId, parseQuery } from "../http";
import { presentReport, reportPost } from "../moderation/report-service";
import {
	bumpPost,
	closePost,
	findPage,
	loadOwnPost,
	loadVisiblePost,
	POST_NAMES,
	stateFilter,
} from "./post-store";
import { type PostPresenter, presentAll, presentOne } from "./present";

export interface PostKindRoutes<T extends PostDoc, R extends object> {
	/** Checks that must pass before a bump (the items are still owned). */
	beforeBump: (deps: TradingDeps, post: T) => Promise<void>;
	kind: PostKind;
	present: PostPresenter<T, R>;
}

export function addPostRoutes<T extends PostDoc, R extends object>(
	app: Hono,
	deps: TradingDeps,
	{ beforeBump, kind, present }: PostKindRoutes<T, R>
): void {
	// The signed-in trader's own posts in every state, hidden ones included.
	app.get("/mine", async (c) => {
		const user = await requireUser(c); // SECURITY PASS: own posts only
		const query = parseQuery(c, minePostsSchema);
		const page = await findPage<T>(
			kind,
			{ ...stateFilter(query.state), ownerId: user.userId },
			query
		);
		return c.json({ ...page, items: await presentAll(page.items, present) });
	});

	app.get("/:id", async (c) => {
		const id = parseId(c, POST_NAMES[kind]);
		const viewer = await optionalUser(c); // SECURITY PASS: owners also see their hidden posts
		return c.json(
			await presentOne(await loadVisiblePost<T>(kind, id, viewer), present)
		);
	});

	app.post("/:id/close", async (c) => {
		const id = parseId(c, POST_NAMES[kind]);
		const user = await requireUser(c); // SECURITY PASS: owner only, via loadOwnPost
		const post = await loadOwnPost<T>(kind, id, user.userId);
		await closePost(post, deps.now());
		return c.json(
			await presentOne(await loadOwnPost<T>(kind, id, user.userId), present)
		);
	});

	app.post("/:id/bump", async (c) => {
		const id = parseId(c, POST_NAMES[kind]);
		const user = await requireUser(c); // SECURITY PASS: owner only, via loadOwnPost
		const post = await loadOwnPost<T>(kind, id, user.userId);
		return c.json(
			await bumpPost(post, deps.now(), () => beforeBump(deps, post))
		);
	});

	app.post("/:id/report", async (c) => {
		const id = parseId(c, POST_NAMES[kind]);
		const user = await requireUser(c); // SECURITY PASS: any signed-in user may report
		const input = await parseBody(c, reportInputSchema);
		const report = await reportPost(kind, id, user, input);
		return c.json(presentReport(report), 201);
	});
}
