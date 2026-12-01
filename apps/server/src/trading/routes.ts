// The Trading board API, mounted at /api/trading. Every expected error leaves
// as a TradingErrorBody (see http.ts).

import { Hono } from "hono";

import { catalogRoutes } from "./catalog/routes";
import { classifiedRoutes } from "./classifieds/routes";
import type { TradingDeps } from "./context";
import { tradingErrorResponse } from "./http";
import { inventoryRoutes } from "./inventory/routes";
import { listingRoutes } from "./listings/routes";
import { moderationRoutes } from "./moderation/routes";
import { traderRoutes } from "./traders/routes";

export function tradingRoutes(deps: TradingDeps): Hono {
	const app = new Hono();
	app.onError(tradingErrorResponse);
	app.route("/items", catalogRoutes(deps.catalog));
	app.route("/inventory", inventoryRoutes(deps));
	app.route("/listings", listingRoutes(deps));
	app.route("/classifieds", classifiedRoutes(deps));
	app.route("/traders", traderRoutes());
	app.route("/moderation", moderationRoutes(deps));
	return app;
}
