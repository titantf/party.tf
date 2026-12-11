// HTTP routes of what a player has equipped in TF2, mounted at
// EQUIPPED_API_PATH (/api/tf/equipped):
//   GET /me                     the signed-in player's own loadout
//   GET /player/:steamId        a player by SteamID64
//   GET /player?profile=<p>     a player by profile link, SteamID64 or name
// Every route takes ?refresh=1 to skip the cache. Answers are the shared
// contract (equippedSchema) and errors its error body (equippedErrorSchema).

import { PROFILE_INPUT_MAX, steamId64Schema } from "@party.tf/tf-equipped";
import { Hono } from "hono";
import { z } from "zod";

import { requireSteamUser } from "../security/guards";
import { rateLimit } from "../security/rate-limit";
import { EquippedProblem, handleEquippedError } from "./errors";
import type { EquippedService } from "./service";

const refreshQuerySchema = z.object({
	refresh: z.enum(["0", "1"]).optional(),
});

const profileQuerySchema = z.object({
	profile: z.string().trim().min(1).max(PROFILE_INPUT_MAX),
});

function parseInput<Schema extends z.ZodType>(
	schema: Schema,
	value: unknown,
	message: string
): z.infer<Schema> {
	const result = schema.safeParse(value);
	if (!result.success) {
		throw new EquippedProblem(400, "invalid_request", message);
	}
	return result.data;
}

const readRefresh = (query: Record<string, string>) => ({
	refresh:
		parseInput(refreshQuerySchema, query, "refresh is 0 or 1").refresh === "1",
});

export function equippedRoutes(service: EquippedService) {
	const routes = new Hono()
		// Answers are per player and kept server-side; shared caches keep none.
		.use(async (c, next) => {
			await next();
			c.header("Cache-Control", "private, no-store");
		})
		// SECURITY PASS: rate limit before any route spends the Steam Web API quota (refresh=1 included).
		.use(rateLimit("steam-web-api"))
		.get("/me", async (c) => {
			const options = readRefresh(c.req.query());
			// SECURITY PASS: session read; sign-in with a linked Steam account required, the Steam id is the session's.
			const { steamId } = await requireSteamUser(c);
			return c.json(await service.forSteamId(steamId, options));
		})
		.get("/player/:steamId", async (c) => {
			const steamId = parseInput(
				steamId64Schema,
				c.req.param("steamId"),
				"Not the SteamID64 of a Steam account"
			);
			const options = readRefresh(c.req.query());
			return c.json(await service.forSteamId(steamId, options));
		})
		.get("/player", async (c) => {
			const query = c.req.query();
			const options = readRefresh(query);
			const { profile } = parseInput(
				profileQuerySchema,
				query,
				`Give ?profile= a steamcommunity.com profile link or name (at most ${PROFILE_INPUT_MAX} characters)`
			);
			return c.json(await service.forProfile(profile, options));
		});
	// Set before the routes are mounted: Hono wraps the mounted routes with it.
	routes.onError(handleEquippedError);
	return routes;
}
