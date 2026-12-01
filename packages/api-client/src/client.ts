// The party.tf API client the web app imports. Contracts and their types are
// imported from "@party.tf/api-client/contracts/<kind>", ApiError from
// "@party.tf/api-client/transport".

import { hudContract } from "./contracts/hud";
import { loadoutContract } from "./contracts/loadout";
import { sceneContract } from "./contracts/scene";
import { createCreationClient } from "./creation-client";
import { type ApiClientOptions, createTransport } from "./transport";

export function createApiClient(options: ApiClientOptions) {
	const request = createTransport(options);
	return {
		huds: createCreationClient(request, hudContract),
		loadouts: createCreationClient(request, loadoutContract),
		scenes: createCreationClient(request, sceneContract),
	};
}

export type ApiClient = ReturnType<typeof createApiClient>;
