// TF2's nine classes, its two teams and the loadout positions a merc wears
// items in, with the numbers Steam's GetPlayerItems uses for them.

export const TF_CLASSES = [
	"scout",
	"soldier",
	"pyro",
	"demoman",
	"heavy",
	"engineer",
	"medic",
	"sniper",
	"spy",
] as const;

export type TfClass = (typeof TF_CLASSES)[number];

export const TF_TEAMS = ["red", "blu"] as const;

export type TfTeam = (typeof TF_TEAMS)[number];

/** Loadout positions in the order TF2's loadout screen lists them. */
export const LOADOUT_POSITIONS = [
	"primary",
	"secondary",
	"melee",
	"pda",
	"pda2",
	"building",
	"head",
	"misc",
	"misc2",
] as const;

export type LoadoutPosition = (typeof LOADOUT_POSITIONS)[number];

/** The cosmetic positions, where an unusual effect shows over the head. */
export const COSMETIC_POSITIONS: readonly LoadoutPosition[] = [
	"head",
	"misc",
	"misc2",
];

/** TF2's class numbers (TF_CLASS_*), the "class" in an item's "equipped". */
export const TF_CLASS_BY_STEAM_NUMBER: ReadonlyMap<number, TfClass> = new Map([
	[1, "scout"],
	[2, "sniper"],
	[3, "soldier"],
	[4, "demoman"],
	[5, "medic"],
	[6, "heavy"],
	[7, "pyro"],
	[8, "spy"],
	[9, "engineer"],
]);

/**
 * TF2's loadout position numbers (loadout_positions_t), the "slot" in an
 * item's "equipped". Utility (3), action (9) and the taunt slots (11 to 18)
 * are not worn, so they have no position here.
 */
export const LOADOUT_POSITION_BY_STEAM_SLOT: ReadonlyMap<
	number,
	LoadoutPosition
> = new Map([
	[0, "primary"],
	[1, "secondary"],
	[2, "melee"],
	[4, "building"],
	[5, "pda"],
	[6, "pda2"],
	[7, "head"],
	[8, "misc"],
	[10, "misc2"],
]);
