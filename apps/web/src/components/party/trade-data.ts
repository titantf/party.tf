// EXAMPLE DATA: standing buy and sell orders for the price check, in keys and
// refined metal. Both are in-game items; party.tf never handles real money.

import { ITEMS } from "./example-data";
import type { Item } from "./parts";

export interface Order {
	by: string;
	price: string;
	when: string;
}

export interface Classified {
	buy: readonly Order[];
	item: Item;
	sell: readonly Order[];
	usual: string;
}

export const CLASSIFIEDS: readonly Classified[] = [
	{
		buy: [
			{ by: "hat_bank", price: "58 keys", when: "4 min" },
			{ by: "unusualhunter", price: "55 keys", when: "1 hr" },
			{ by: "scrap.banker", price: "52 keys", when: "3 hr" },
		],
		item: ITEMS.teamCaptain,
		sell: [
			{ by: "hatsimulator2007", price: "64 keys", when: "2 min" },
			{ by: "burning.cap", price: "67 keys", when: "40 min" },
		],
		usual: "about 60 keys",
	},
	{
		buy: [
			{ by: "le_sapeur", price: "3.11 ref", when: "9 min" },
			{ by: "scrap.banker", price: "3 ref", when: "1 hr" },
		],
		item: ITEMS.fancyFedora,
		sell: [
			{ by: "hat_bank", price: "3.44 ref", when: "12 min" },
			{ by: "tavish.d", price: "3.55 ref", when: "2 hr" },
			{ by: "pocket.medic", price: "4 ref", when: "5 hr" },
		],
		usual: "about 3.3 ref",
	},
	{
		buy: [{ by: "batters_up", price: "11 ref", when: "1 hr" }],
		item: ITEMS.scattergun,
		sell: [
			{ by: "scrap.banker", price: "12.66 ref", when: "9 min" },
			{ by: "strange.parts", price: "13 ref", when: "3 hr" },
		],
		usual: "about 12 ref",
	},
];

export const QUALITY_FILTERS = [
	"All",
	"Unusual",
	"Strange",
	"Vintage",
	"Genuine",
] as const;
