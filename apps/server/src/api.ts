// The creations API (loadouts, saved HUDs, saved SFM scenes), built apart from
// the server entry so tests can mount it on a test database without the auth
// and AI services the entry starts.

import { hudContract } from "@party.tf/api-client/contracts/hud";
import { loadoutContract } from "@party.tf/api-client/contracts/loadout";
import { sceneContract } from "@party.tf/api-client/contracts/scene";
import { Hono } from "hono";

import type { ItemCatalog } from "./catalog/item-catalog";
import { hudKind, loadoutKind, sceneKind } from "./creations/kinds";
import { creationRoutes } from "./creations/routes";
import { handleApiError } from "./http/errors";

export interface ApiDependencies {
	catalog: ItemCatalog;
}

export function createApi({ catalog }: ApiDependencies) {
	const api = new Hono()
		.route(`/${loadoutContract.path}`, creationRoutes(loadoutKind(catalog)))
		.route(`/${hudContract.path}`, creationRoutes(hudKind))
		.route(`/${sceneContract.path}`, creationRoutes(sceneKind));
	// Set before the API is mounted: Hono wraps the mounted routes with it.
	api.onError(handleApiError);
	return api;
}
