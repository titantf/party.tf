// EXAMPLE DATA for the design build. The live wire reads the newest public
// loadouts, clips, HUDs and trades from the API.

import type { ToolId } from "./tools";

export const WIRE: readonly { text: string; tool: ToolId }[] = [
	{ text: "Miss Pauling's intern saved Sunday Best Soldier", tool: "loadouts" },
	{
		text: "New trade: Team Captain for 2 keys and a Bill's Hat",
		tool: "trading",
	},
	{ text: "Dell_Conagher shared Blueprint HUD, 16:9 and 4:3", tool: "hud" },
	{
		text: "Clip of the hour: Heavy, Kazotsky Kick, 2Fort at noon",
		tool: "sfm",
	},
	{ text: "31 loadouts saved in the last hour", tool: "loadouts" },
	{
		text: "New trade: Strange Scattergun wanted, paying in metal",
		tool: "trading",
	},
	{ text: "tavish.d rendered a poster in the Anime Cel look", tool: "sfm" },
];
