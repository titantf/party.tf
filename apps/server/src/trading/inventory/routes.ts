// /api/trading/inventory: the signed-in trader's own TF2 backpack, imported
// from Steam and cached for a few minutes.

import { inventoryQuerySchema } from "@party.tf/api-client/trading/items";
import { Hono } from "hono";

import { requireSteamUser } from "../../security/guards";
import type { TradingDeps } from "../context";
import { parseQuery } from "../http";

export function inventoryRoutes(deps: TradingDeps): Hono {
	const app = new Hono();

	app.get("/", async (c) => {
		const user = await requireSteamUser(c); // SECURITY PASS: the steam id comes from the linked account, never the client
		const { refresh } = parseQuery(c, inventoryQuerySchema);
		return c.json(await deps.inventory.get(user.steamId, { refresh }));
	});

	return app;
}
