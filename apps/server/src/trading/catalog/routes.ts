// /api/trading/items: search the TF2 item catalog and the attributes a filter
// bar offers. Public.

import { defindexSchema } from "@party.tf/api-client/trading/item-spec";
import { catalogSearchSchema } from "@party.tf/api-client/trading/items";
import { Hono } from "hono";
import { z } from "zod";

import { notFound, parseParam, parseQuery } from "../http";
import type { Catalog } from "./catalog";

/** A defindex in a URL path, as text. */
const defindexParamSchema = z
	.string()
	.regex(/^\d{1,7}$/, "Not a defindex")
	.transform(Number)
	.pipe(defindexSchema);

export function catalogRoutes(catalog: Catalog): Hono {
	const app = new Hono();

	app.get("/", (c) =>
		c.json(catalog.search(parseQuery(c, catalogSearchSchema)))
	);

	app.get("/attributes", (c) => c.json(catalog.attributes()));

	app.get("/:defindex", (c) => {
		const defindex = parseParam(c, "defindex", defindexParamSchema);
		const item = catalog.item(defindex);
		if (!item) {
			throw notFound("Item");
		}
		return c.json(item);
	});

	return app;
}
