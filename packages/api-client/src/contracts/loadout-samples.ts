// A known-good loadout of stock Scout weapons (all in the item catalog), used
// by the web app's API check page and by the server tests.

import type { Loadout } from "./loadout";

export const STOCK_SCOUT_PAYLOAD: Loadout["Payload"] = {
	camera: { fov: 40, position: [0, 60, 180], target: [0, 50, 0] },
	class: "scout",
	items: [
		{ defindex: 13, slot: "primary" },
		{ defindex: 23, slot: "secondary" },
		{ defindex: 0, slot: "melee" },
	],
	light: "studio",
	pose: "primary",
	schemaVersion: 1,
	team: "red",
};
