// /api/trading/classifieds: buy and sell orders, order books and matches.

import {
	type ClassifiedCreated,
	classifiedBrowseSchema,
	classifiedInputSchema,
	classifiedUpdateSchema,
	type OrderBook,
	orderBookQuerySchema,
} from "@party.tf/api-client/trading/classified";
import type { ClassifiedDoc } from "@party.tf/db/models/trading/classified.model";
import { Hono } from "hono";

import { optionalUser, requireSteamUser } from "../../security/guards";
import type { TradingDeps } from "../context";
import { parseBody, parseId, parseQuery } from "../http";
import { addPostRoutes } from "../posts/post-routes";
import { findPage, loadOwnPost, loadVisiblePost } from "../posts/post-store";
import { loadPostContext, presentAll, presentOne } from "../posts/present";
import {
	classifiedBrowseFilter,
	createClassified,
	findMatches,
	orderBook,
	presentClassified,
	updateClassified,
	verifySellItemStillOwned,
} from "./classified-service";

export function classifiedRoutes(deps: TradingDeps): Hono {
	const app = new Hono();

	app.get("/", async (c) => {
		const query = parseQuery(c, classifiedBrowseSchema);
		const page = await findPage<ClassifiedDoc>(
			"classified",
			classifiedBrowseFilter(query),
			query
		);
		return c.json({
			...page,
			items: await presentAll(page.items, presentClassified),
		});
	});

	app.get("/book", async (c) => {
		const { buys, sells } = await orderBook(
			parseQuery(c, orderBookQuerySchema)
		);
		const context = await loadPostContext([...buys, ...sells]);
		const book: OrderBook = {
			buys: buys.map((order) => presentClassified(order, context)),
			sells: sells.map((order) => presentClassified(order, context)),
		};
		return c.json(book);
	});

	app.post("/", async (c) => {
		const user = await requireSteamUser(c); // SECURITY PASS: sell orders are checked against this user's own backpack
		const input = await parseBody(c, classifiedInputSchema);
		const order = await createClassified(deps, user, input);
		const matches = await findMatches(order);
		const context = await loadPostContext([order, ...matches]);
		const created: ClassifiedCreated = {
			matches: matches.map((match) => presentClassified(match, context)),
			order: presentClassified(order, context),
		};
		return c.json(created, 201);
	});

	app.get("/:id/matches", async (c) => {
		const id = parseId(c, "Order");
		const viewer = await optionalUser(c); // SECURITY PASS: owners also see matches of their hidden orders
		const order = await loadVisiblePost<ClassifiedDoc>(
			"classified",
			id,
			viewer
		);
		return c.json(
			await presentAll(await findMatches(order), presentClassified)
		);
	});

	app.post("/:id", async (c) => {
		const id = parseId(c, "Order");
		const user = await requireSteamUser(c); // SECURITY PASS: owner only, via loadOwnPost
		const update = await parseBody(c, classifiedUpdateSchema);
		const order = await loadOwnPost<ClassifiedDoc>(
			"classified",
			id,
			user.userId
		);
		const updated = await updateClassified(user, order, update);
		return c.json(await presentOne(updated, presentClassified));
	});

	addPostRoutes<ClassifiedDoc, ReturnType<typeof presentClassified>>(
		app,
		deps,
		{
			beforeBump: verifySellItemStillOwned,
			kind: "classified",
			present: presentClassified,
		}
	);
	return app;
}
