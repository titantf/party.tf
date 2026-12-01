// /api/trading/moderation: the report queue and hiding posts. Moderators only.

import {
	reportQuerySchema,
	visibilityInputSchema,
} from "@party.tf/api-client/trading/posts";
import { Hono } from "hono";

import { requireModerator } from "../../security/moderator";
import type { TradingDeps } from "../context";
import { parseBody, parseId, parseQuery } from "../http";
import { listReports, setVisibility } from "./report-service";

export function moderationRoutes(deps: TradingDeps): Hono {
	const app = new Hono();

	app.get("/reports", async (c) => {
		await requireModerator(c); // SECURITY PASS: moderators only
		return c.json(await listReports(parseQuery(c, reportQuerySchema)));
	});

	app.post("/posts/:id/visibility", async (c) => {
		const moderator = await requireModerator(c); // SECURITY PASS: moderators only
		const id = parseId(c, "Post");
		const input = await parseBody(c, visibilityInputSchema);
		return c.json(await setVisibility(id, moderator, input, deps.now()));
	});

	return app;
}
