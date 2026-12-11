// The four tools: the modes of the lobby. Order, names, team colour and
// where each one stands in the rec room painting. Every screen reads from
// this list, so the bar, the lobby and the backdrop cannot drift apart.

import type { Route } from "next";

export type ToolId = "loadouts" | "sfm" | "hud" | "outpost";
export type Team = "red" | "ylw" | "blu" | "grn";

interface Tool {
	/** Station centre in the room painting, percent of its width. */
	at: number;
	/** What the lobby's start button says. */
	go: string;
	href: Route;
	id: ToolId;
	/** Three words on what the mode is for. */
	kicker: string;
	name: string;
	team: Team;
}

export const TOOLS: readonly Tool[] = [
	{
		at: 13.6,
		go: "Open the lockers",
		href: "/loadouts",
		id: "loadouts",
		kicker: "Dress the merc",
		name: "Loadouts",
		team: "red",
	},
	{
		at: 37.4,
		go: "Roll film",
		href: "/sfm",
		id: "sfm",
		kicker: "Shoot the scene",
		name: "Easy SFM",
		team: "ylw",
	},
	{
		at: 56.4,
		go: "Start drafting",
		href: "/hud",
		id: "hud",
		kicker: "Draw the HUD",
		name: "HUD builder",
		team: "blu",
	},
	{
		at: 74.1,
		go: "Enter the Outpost",
		href: "/outpost",
		id: "outpost",
		kicker: "Swap the goods",
		name: "The Outpost",
		team: "grn",
	},
];

export function toolById(id: ToolId): Tool {
	const tool = TOOLS.find((entry) => entry.id === id);
	if (!tool) {
		throw new Error(`Unknown tool: ${id}`);
	}
	return tool;
}

export function isToolId(value: string): value is ToolId {
	return TOOLS.some((tool) => tool.id === value);
}
