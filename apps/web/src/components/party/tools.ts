// The four tools. Order, names, team colour and where each one stands in the
// rec room painting. Every screen reads from this list, so the bar, the scene
// and the home page cannot drift apart.

export type ToolId = "loadouts" | "sfm" | "hud" | "trading";
export type Team = "red" | "ylw" | "blu" | "grn";

export interface Tool {
	/** Station centre in the room painting, percent of its width. */
	at: number;
	blurb: string;
	go: string;
	href: string;
	id: ToolId;
	kicker: string;
	name: string;
	station: string;
	team: Team;
}

export const TOOLS: readonly Tool[] = [
	{
		at: 13.6,
		blurb:
			"Dress any class, light it properly and keep the result. Save your own, share a link, or borrow someone else's.",
		go: "Open the lockers",
		href: "/loadouts",
		id: "loadouts",
		kicker: "Dress the merc",
		name: "Loadouts",
		station: "The lockers",
		team: "red",
	},
	{
		at: 37.4,
		blurb:
			"Pick a set, a cast and a moment. The poses, taunts and lighting are built in, so the first frame already looks good.",
		go: "Roll film",
		href: "/sfm",
		id: "sfm",
		kicker: "Shoot the scene",
		name: "Easy SFM",
		station: "The film set",
		team: "ylw",
	},
	{
		at: 56.4,
		blurb:
			"Drag every element where you want it, set your own font and export a HUD folder that drops into tf/custom.",
		go: "Start drafting",
		href: "/hud",
		id: "hud",
		kicker: "Draw the HUD",
		name: "HUD builder",
		station: "The drafting table",
		team: "blu",
	},
	{
		at: 74.1,
		blurb:
			"Post what you have and what you want, the way the old boards did it. Items for items, no real money.",
		go: "Read the board",
		href: "/trading",
		id: "trading",
		kicker: "Swap the goods",
		name: "Trading",
		station: "The notice board",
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
