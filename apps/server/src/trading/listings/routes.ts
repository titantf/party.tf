// /api/trading/listings: outpost-style trade listings.

import {
	listingBrowseSchema,
	listingInputSchema,
	listingUpdateSchema,
} from "@party.tf/api-client/trading/listing";
import type { ListingDoc } from "@party.tf/db/models/trading/listing.model";
import { Hono } from "hono";

import { requireSteamUser } from "../../security/guards";
import type { TradingDeps } from "../context";
import { parseBody, parseId, parseQuery } from "../http";
import { addPostRoutes } from "../posts/post-routes";
import { findPage, loadOwnPost } from "../posts/post-store";
import { presentAll, presentOne } from "../posts/present";
import {
	createListing,
	listingBrowseFilter,
	updateListing,
	verifyHavesStillOwned,
} from "./listing-service";
import { presentListing } from "./present-listing";

export function listingRoutes(deps: TradingDeps): Hono {
	const app = new Hono();

	app.get("/", async (c) => {
		const query = parseQuery(c, listingBrowseSchema);
		const page = await findPage<ListingDoc>(
			"listing",
			listingBrowseFilter(query),
			query
		);
		return c.json({
			...page,
			items: await presentAll(page.items, presentListing),
		});
	});

	app.post("/", async (c) => {
		const user = await requireSteamUser(c); // SECURITY PASS: haves are checked against this user's own backpack
		const input = await parseBody(c, listingInputSchema);
		const listing = await createListing(deps, user, input);
		return c.json(await presentOne(listing, presentListing), 201);
	});

	app.post("/:id", async (c) => {
		const id = parseId(c, "Listing");
		const user = await requireSteamUser(c); // SECURITY PASS: owner only, via loadOwnPost
		const update = await parseBody(c, listingUpdateSchema);
		const listing = await loadOwnPost<ListingDoc>("listing", id, user.userId);
		const updated = await updateListing(deps, user, listing, update);
		return c.json(await presentOne(updated, presentListing));
	});

	addPostRoutes<ListingDoc, ReturnType<typeof presentListing>>(app, deps, {
		beforeBump: verifyHavesStillOwned,
		kind: "listing",
		present: presentListing,
	});
	return app;
}
