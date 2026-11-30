// EXAMPLE DATA for the design build. Every name, count and price in this file
// is made up so the screens have something to show. The live screens read
// loadouts, trades, HUDs and clips from the API.

import type { Item, Quality } from "./parts";

function item(
	icon: string,
	name: string,
	quality: Quality = "unique",
	note?: string
): Item {
	return { icon, name, note, quality };
}

export const ITEMS = {
	ambassador: item(
		"backpack/weapons/c_models/c_ambassador/parts/c_ambassador_opt",
		"Ambassador",
		"strange"
	),
	atomizer: item(
		"backpack/workshop/weapons/c_models/c_bonk_bat/c_bonk_bat",
		"Atomizer"
	),
	billycock: item(
		"backpack/player/items/spy/derby_hat",
		"Backbiter's Billycock",
		"vintage"
	),
	blackBox: item(
		"backpack/workshop/weapons/c_models/c_blackbox/c_blackbox",
		"Black Box",
		"strange"
	),
	bonkHelm: item("backpack/player/items/scout/bonk_helmet", "Bonk Helm"),
	brigadeHelm: item(
		"backpack/player/items/pyro/fireman_helmet",
		"Brigade Helm",
		"vintage"
	),
	buffBanner: item(
		"backpack/weapons/c_models/c_buffpack/c_buffpack",
		"Buff Banner"
	),
	engineersCap: item(
		"backpack/player/items/engineer/engineer_train_hat",
		"Engineer's Cap",
		"unusual"
	),
	escapePlan: item(
		"backpack/weapons/c_models/c_pickaxe/c_pickaxe",
		"Escape Plan"
	),
	eyelander: item(
		"backpack/weapons/c_models/c_claymore/c_claymore",
		"Eyelander",
		"strange"
	),
	fancyFedora: item(
		"backpack/player/items/spy/spy_hat",
		"Fancy Fedora",
		"genuine"
	),
	festiveRocket: item(
		"backpack/weapons/c_models/c_rocketlauncher/c_rocketlauncher_xmas",
		"Festive Rocket Launcher",
		"strange"
	),
	fez: item("backpack/player/items/spy/fez", "Familiar Fez"),
	forceANature: item(
		"backpack/weapons/c_models/c_double_barrel",
		"Force-A-Nature"
	),
	frontierJustice: item(
		"backpack/weapons/c_models/c_frontierjustice/c_frontierjustice",
		"Frontier Justice",
		"collectors"
	),
	gunboats: item("backpack/weapons/c_models/c_rocketboots_soldier", "Gunboats"),
	hatWithNoName: item(
		"backpack/workshop/player/items/all_class/fwk_cowboyhat/fwk_cowboyhat",
		"Hat With No Name"
	),
	kabuto: item(
		"backpack/player/items/soldier/soldier_samurai",
		"Killer's Kabuto",
		"unusual"
	),
	madMilk: item(
		"backpack/workshop/weapons/c_models/c_madmilk/c_madmilk",
		"Mad Milk"
	),
	mannCoCap: item(
		"backpack/player/items/all_class/all_manncap",
		"Mann Co. Cap",
		"genuine"
	),
	marketGardener: item(
		"backpack/workshop/weapons/c_models/c_market_gardener/c_market_gardener",
		"Market Gardener",
		"strange"
	),
	mediGun: item(
		"backpack/weapons/c_models/c_medigun/c_medigun",
		"Medi Gun",
		"strange"
	),
	original: item(
		"backpack/workshop_partner/weapons/c_models/c_bet_rocketlauncher/c_bet_rocketlauncher",
		"Original",
		"genuine"
	),
	panama: item(
		"backpack/player/items/sniper/straw_hat",
		"Professional's Panama"
	),
	pickelhaube: item(
		"backpack/player/items/medic/medic_helmet",
		"Prussian Pickelhaube",
		"vintage"
	),
	pillarOfHats: item(
		"backpack/player/items/demo/hat_first_nr",
		"Towering Pillar of Hats",
		"unusual"
	),
	rocketLauncher: item(
		"backpack/weapons/w_models/w_rocketlauncher",
		"Rocket Launcher",
		"strange"
	),
	sandvich: item("backpack/weapons/c_models/c_sandwich/c_sandwich", "Sandvich"),
	scattergun: item(
		"backpack/weapons/c_models/c_scattergun",
		"Scattergun",
		"strange"
	),
	stovePipe: item(
		"backpack/player/items/demo/top_hat",
		"Scotsman's Stove Pipe"
	),
	teamCaptain: item(
		"backpack/player/items/soldier/soldier_officer",
		"Team Captain",
		"unusual"
	),
	tenGallon: item(
		"backpack/player/items/engineer/engineer_cowboy_hat",
		"Texas Ten Gallon"
	),
	tyrantsHelm: item(
		"backpack/player/items/soldier/soldier_viking",
		"Tyrant's Helm"
	),
	ubersaw: item(
		"backpack/weapons/c_models/c_ubersaw/c_ubersaw",
		"Ubersaw",
		"strange"
	),
	ushanka: item(
		"backpack/player/items/heavy/heavy_ushanka",
		"Officer's Ushanka",
		"strange"
	),
	wrench: item("backpack/weapons/w_models/w_wrench", "Wrench", "strange"),
} as const;

export type ClassId =
	| "scout"
	| "soldier"
	| "pyro"
	| "demoman"
	| "heavy"
	| "engineer"
	| "medic"
	| "sniper"
	| "spy";

export const CLASSES: readonly { id: ClassId; name: string }[] = [
	{ id: "scout", name: "Scout" },
	{ id: "soldier", name: "Soldier" },
	{ id: "pyro", name: "Pyro" },
	{ id: "demoman", name: "Demoman" },
	{ id: "heavy", name: "Heavy" },
	{ id: "engineer", name: "Engineer" },
	{ id: "medic", name: "Medic" },
	{ id: "sniper", name: "Sniper" },
	{ id: "spy", name: "Spy" },
];

export interface SavedLoadout {
	by: string;
	classId: ClassId;
	hat: Item;
	items: readonly Item[];
	name: string;
	saves: number;
}

export const LOADOUTS: readonly SavedLoadout[] = [
	{
		by: "Miss Pauling's intern",
		classId: "soldier",
		hat: ITEMS.teamCaptain,
		items: [
			ITEMS.teamCaptain,
			ITEMS.original,
			ITEMS.gunboats,
			ITEMS.marketGardener,
		],
		name: "Sunday Best Soldier",
		saves: 412,
	},
	{
		by: "Dell_Conagher",
		classId: "engineer",
		hat: ITEMS.tenGallon,
		items: [ITEMS.tenGallon, ITEMS.frontierJustice, ITEMS.wrench],
		name: "Lone Star Classic",
		saves: 268,
	},
	{
		by: "tavish.d",
		classId: "demoman",
		hat: ITEMS.stovePipe,
		items: [ITEMS.stovePipe, ITEMS.eyelander],
		name: "Highland Formal",
		saves: 197,
	},
	{
		by: "batters_up",
		classId: "scout",
		hat: ITEMS.bonkHelm,
		items: [ITEMS.bonkHelm, ITEMS.forceANature, ITEMS.madMilk, ITEMS.atomizer],
		name: "Bonk Boy Deluxe",
		saves: 154,
	},
	{
		by: "herr_doktor",
		classId: "medic",
		hat: ITEMS.pickelhaube,
		items: [ITEMS.pickelhaube, ITEMS.mediGun, ITEMS.ubersaw],
		name: "Prussian House Call",
		saves: 131,
	},
	{
		by: "le_sapeur",
		classId: "spy",
		hat: ITEMS.fancyFedora,
		items: [ITEMS.fancyFedora, ITEMS.ambassador],
		name: "Gentleman of Fortune",
		saves: 96,
	},
];

export interface Trade {
	bumped: string;
	by: string;
	has: readonly Item[];
	id: string;
	notes: string;
	rep: number;
	wants: readonly Item[];
	wantsText?: string;
}

export const TRADES: readonly Trade[] = [
	{
		bumped: "2 min ago",
		by: "hatsimulator2007",
		has: [ITEMS.teamCaptain, ITEMS.stovePipe],
		id: "t-1042",
		notes:
			"Burning Flames Team Captain, with a Stove Pipe thrown in. Looking for other Soldier unusuals or a clean Kabuto. Not in a hurry, send what you have.",
		rep: 312,
		wants: [ITEMS.kabuto, ITEMS.pillarOfHats],
		wantsText: "or offers",
	},
	{
		bumped: "9 min ago",
		by: "scrap.banker",
		has: [
			ITEMS.scattergun,
			ITEMS.rocketLauncher,
			ITEMS.mediGun,
			ITEMS.wrench,
			ITEMS.eyelander,
		],
		id: "t-1041",
		notes:
			"Clearing out stranges. One hat per two stranges, or pick three for a Bill's.",
		rep: 88,
		wants: [ITEMS.fez, ITEMS.panama, ITEMS.hatWithNoName],
	},
	{
		bumped: "24 min ago",
		by: "le_sapeur",
		has: [ITEMS.fancyFedora, ITEMS.ambassador],
		id: "t-1039",
		notes:
			"Genuine Fedora and a Strange Ambassador with 4,000 kills on it. Want a Vintage hat for Spy or Sniper.",
		rep: 41,
		wants: [ITEMS.billycock, ITEMS.brigadeHelm],
	},
	{
		bumped: "1 hr ago",
		by: "new_to_trading",
		has: [ITEMS.madMilk, ITEMS.sandvich, ITEMS.atomizer, ITEMS.escapePlan],
		id: "t-1036",
		notes: "First trade here. Spare weapons for any craft hat, I am not picky.",
		rep: 0,
		wants: [ITEMS.tyrantsHelm, ITEMS.mannCoCap],
		wantsText: "any craft hat",
	},
];

export interface HudEntry {
	by: string;
	name: string;
	ratios: string;
	tags: string;
}

export const HUDS: readonly HudEntry[] = [
	{
		by: "Dell_Conagher",
		name: "Blueprint HUD",
		ratios: "16:9 · 4:3",
		tags: "Minimal",
	},
	{
		by: "pocket.medic",
		name: "Uber Clean",
		ratios: "16:9 · 16:10 · 21:9",
		tags: "Competitive",
	},
	{ by: "tavish.d", name: "Stove Pipe", ratios: "16:9", tags: "Vanilla plus" },
];

export interface Clip {
	by: string;
	classId: ClassId;
	length: string;
	/** A look of the stage: TF2's own shading or the anime cel. */
	look: "team" | "cel";
	set: string;
	title: string;
}

export const CLIPS: readonly Clip[] = [
	{
		by: "herr_doktor",
		classId: "medic",
		length: "15 s",
		look: "team",
		set: "2fort",
		title: "Kazotsky Kick at 2Fort",
	},
	{
		by: "batters_up",
		classId: "scout",
		length: "Poster",
		look: "cel",
		set: "upward",
		title: "Scout, home run pose",
	},
	{
		by: "le_sapeur",
		classId: "spy",
		length: "5 s loop",
		look: "team",
		set: "decoy",
		title: "A quiet cigarette",
	},
	{
		by: "tavish.d",
		classId: "demoman",
		length: "Poster",
		look: "cel",
		set: "badlands",
		title: "Highland sunset",
	},
];
