// EXAMPLE DATA for the design build. Every name, count and price in this file
// is made up so the screens have something to show. The live screens read
// loadouts, trades, HUDs and clips from the API.

import type { TfClass } from "@party.tf/stage";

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

export interface SavedLoadout {
	by: string;
	classId: TfClass;
	/** The item that stands for it in a one line row. */
	hat: Item;
	name: string;
	/** The loadout as its link writes it: slots by definition index. */
	query: string;
	saves: number;
}

function saved(
	classId: TfClass,
	slots: string,
	hat: Item,
	name: string,
	by: string,
	saves: number
): SavedLoadout {
	return { by, classId, hat, name, query: `c=${classId}&${slots}`, saves };
}

export const LOADOUTS: readonly SavedLoadout[] = [
	saved(
		"soldier",
		"primary=513&secondary=133&melee=416&cosmetic1=378&cosmetic2=446",
		ITEMS.teamCaptain,
		"Sunday Best Soldier",
		"Miss Pauling's intern",
		412
	),
	saved(
		"pyro",
		"primary=215&secondary=39&melee=38&cosmetic1=105&cosmetic2=102&effect=burning-flames",
		ITEMS.brigadeHelm,
		"Fire Marshal",
		"mmmph_mph",
		344
	),
	saved(
		"engineer",
		"primary=141&secondary=140&cosmetic1=94",
		ITEMS.tenGallon,
		"Lone Star Classic",
		"Dell_Conagher",
		268
	),
	saved(
		"heavy",
		"primary=424&secondary=42&melee=43&cosmetic1=96",
		ITEMS.ushanka,
		"Iron Curtain Call",
		"misha.pootis",
		231
	),
	saved(
		"demoman",
		"secondary=131&melee=132&cosmetic1=120&held=melee",
		ITEMS.stovePipe,
		"Highland Formal",
		"tavish.d",
		197
	),
	saved(
		"scout",
		"primary=45&secondary=222&melee=450&cosmetic1=106&cosmetic2=451",
		ITEMS.bonkHelm,
		"Bonk Boy Deluxe",
		"batters_up",
		154
	),
	saved(
		"medic",
		"primary=305&secondary=35&cosmetic1=50&held=secondary",
		ITEMS.pickelhaube,
		"Prussian House Call",
		"herr_doktor",
		131
	),
	saved(
		"sniper",
		"primary=56&secondary=58&melee=232&cosmetic1=109",
		ITEMS.panama,
		"Outback Tracker",
		"piss_poor_planning",
		118
	),
	saved(
		"spy",
		"secondary=61&melee=225&cosmetic1=55&held=secondary",
		ITEMS.fancyFedora,
		"Gentleman of Fortune",
		"le_sapeur",
		96
	),
	saved(
		"soldier",
		"primary=228&melee=775&cosmetic1=251-pb8383b&light=dusk",
		ITEMS.blackBox,
		"Parade Ground",
		"jane.doe",
		88
	),
	saved(
		"heavy",
		"melee=43&cosmetic1=246&cosmetic2=49&held=melee",
		ITEMS.ushanka,
		"Boxing Day",
		"sasha_fan_1",
		73
	),
	saved(
		"engineer",
		"primary=527&cosmetic1=95&effect=green-energy&light=spot",
		ITEMS.engineersCap,
		"Night Shift",
		"sentry_down",
		61
	),
];

/** A comment on a trade. `when` is its time, already worded. */
export interface TradeComment {
	body: string;
	by: string;
	/** The trade's own poster answering, marked as on TF2 Outpost. */
	byOwner: boolean;
	id: string;
	when: string;
}

export interface Trade {
	bumped: string;
	by: string;
	comments?: readonly TradeComment[];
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
		comments: [
			{
				body: "Would you take a Green Confetti Kabuto with sweets on top?",
				by: "burning.cap",
				byOwner: false,
				id: "c-1",
				when: "1 min ago",
			},
			{
				body: "Depends on the sweets. Send the offer and I will look tonight.",
				by: "hatsimulator2007",
				byOwner: true,
				id: "c-2",
				when: "1 min ago",
			},
			{
				body: "Fair ask for Burning Flames. Good luck with the sale.",
				by: "hat_bank",
				byOwner: false,
				id: "c-3",
				when: "just now",
			},
		],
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
		comments: [
			{
				body: "Is the Eyelander still there?",
				by: "tavish.d",
				byOwner: false,
				id: "c-4",
				when: "6 min ago",
			},
		],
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

interface HudEntry {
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

interface Clip {
	by: string;
	classId: TfClass;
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
