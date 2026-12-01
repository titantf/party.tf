// TF2's two teams, RED and BLU: which skin a merc and his items wear, and
// the colours the editor marks a merc with.

export const TEAM_IDS = ["red", "blu"] as const;

export type TeamId = (typeof TEAM_IDS)[number];

/** Each team's colour as TF2's HUD paints it, "#rrggbb". */
export const TEAM_COLORS: Readonly<Record<TeamId, string>> = {
	blu: "#5885a2",
	red: "#b8383b",
};

export function isTeamId(value: string): value is TeamId {
	return (TEAM_IDS as readonly string[]).includes(value);
}
