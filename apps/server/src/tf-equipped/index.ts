// The equipped-items API, wired: Steam Web API client, cached service and
// routes. Built apart from the server entry so tests and the live check can
// mount it without the database and auth services the entry starts.

import { equippedRoutes } from "./routes";
import { createEquippedService, type EquippedServiceOptions } from "./service";
import { createSteamWebApi, type SteamWebApiOptions } from "./steam-web-api";

export type EquippedApiOptions = SteamWebApiOptions &
	Omit<EquippedServiceOptions, "steam">;

export function createEquippedApi({
	fetch,
	key,
	timeoutMs,
	...service
}: EquippedApiOptions) {
	return equippedRoutes(
		createEquippedService({
			...service,
			steam: createSteamWebApi({ fetch, key, timeoutMs }),
		})
	);
}
