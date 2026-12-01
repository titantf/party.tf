// Turns Steam's description of a TF2 asset into the board's item model: the
// defindex and quality from app_data, the attributes from the item's name and
// description lines. Items read here are concrete: every boolean attribute
// and the killstreak tier are set, and effect, paint and craft number are set
// when the item has them.

import {
	type ItemSpec,
	QUALITIES,
	QUALITY_IDS,
	type Quality,
	TF2_CLASSES,
} from "@party.tf/api-client/trading/item-spec";
import type {
	CatalogItem,
	CatalogKind,
	OwnedItem,
} from "@party.tf/api-client/trading/items";
import {
	QUALITY_NAMES,
	specDisplayName,
} from "@party.tf/api-client/trading/naming";
import { paintByName } from "@party.tf/api-client/trading/paints";

import type { Catalog } from "../catalog/catalog";
import type { SteamAsset, SteamDescription } from "./steam-client";

/** Steam's image CDN; icon_url is a path below it. */
const STEAM_ICON_BASE =
	"https://community.cloudflare.steamstatic.com/economy/image";

const QUALITY_BY_ID = new Map(
	QUALITIES.map((name) => [QUALITY_IDS[name], name])
);

/** Quality tag internal names Steam uses, for items without app_data. */
const QUALITY_BY_TAG: Readonly<Record<string, Quality>> = {
	collectors: "collectors",
	community: "community",
	developer: "valve",
	haunted: "haunted",
	normal: "normal",
	paintkitweapon: "decorated",
	rarity1: "genuine",
	rarity4: "unusual",
	selfmade: "selfmade",
	strange: "strange",
	unique: "unique",
	vintage: "vintage",
};

const EFFECT_LINE = /^★ Unusual Effect: (.+)$/;
const PAINT_LINE = /^Paint Color: (.+)$/;
const UNCRAFTABLE_LINE = /Not Usable in Crafting/;
const CRAFT_NUMBER = / #(\d{1,10})$/;
const AUSTRALIUM = /(?:^|\s)Australium (?!Gold$)/;
const FESTIVIZED = /(?:^|\s)Festivized\s/;
const STRANGE_PREFIX = /^Strange\s/;

const EQUIPMENT_KINDS: ReadonlySet<CatalogKind> = new Set([
	"weapon",
	"cosmetic",
]);

/** Killstreak tiers by the words Steam writes in the item name, highest first. */
const KILLSTREAK_WORDS: readonly [RegExp, 1 | 2 | 3][] = [
	[/(?:^|\s)Professional Killstreak\s/, 3],
	[/(?:^|\s)Specialized Killstreak\s/, 2],
	[/(?:^|\s)Killstreak\s/, 1],
];

function tagValue(description: SteamDescription, category: string): string[] {
	return (description.tags ?? [])
		.filter((tag) => tag.category === category)
		.map((tag) => tag.internal_name.toLowerCase());
}

function lineMatch(
	description: SteamDescription,
	pattern: RegExp
): string | undefined {
	for (const line of description.descriptions ?? []) {
		const match = pattern.exec(line.value.trim());
		if (match) {
			return match[1] ?? match[0];
		}
	}
}

function readQuality(description: SteamDescription): Quality | undefined {
	const id = description.app_data?.quality;
	if (id !== undefined) {
		return QUALITY_BY_ID.get(Number(id));
	}
	const [tag] = tagValue(description, "Quality");
	return tag === undefined ? undefined : QUALITY_BY_TAG[tag];
}

function readKillstreak(name: string): 0 | 1 | 2 | 3 {
	for (const [pattern, tier] of KILLSTREAK_WORDS) {
		if (pattern.test(name)) {
			return tier;
		}
	}
	return 0;
}

/** The base name Steam would show without quality and attribute words. */
function baseNameOf(hashName: string, quality: Quality | undefined): string {
	let name = hashName;
	for (const word of [
		"Strange",
		quality && quality !== "unique" && quality !== "strange"
			? QUALITY_NAMES[quality]
			: "",
		"Festivized",
		"Professional Killstreak",
		"Specialized Killstreak",
		"Killstreak",
		"Australium",
	]) {
		if (word && name.toLowerCase().startsWith(`${word.toLowerCase()} `)) {
			name = name.slice(word.length + 1);
		}
	}
	return name;
}

/** The defindex of the item, and its catalog entry when the catalog has it. */
function identify(
	description: SteamDescription,
	hashName: string,
	quality: Quality,
	catalog: Catalog
): { catalogItem: CatalogItem | undefined; defindex: number } | undefined {
	const fromAppData = Number(description.app_data?.def_index);
	if (Number.isInteger(fromAppData)) {
		return { catalogItem: catalog.item(fromAppData), defindex: fromAppData };
	}
	// The whole name first: trade goods such as "Strange Part: Kills" or
	// "Killstreak Rocket Launcher Kit" start with words that are attributes on
	// equipment.
	const catalogItem =
		catalog.itemByName(hashName) ??
		catalog.itemByName(baseNameOf(hashName, quality));
	return catalogItem && { catalogItem, defindex: catalogItem.defindex };
}

/**
 * The attributes Steam writes as words in the name. They belong to equipment
 * only: on trade goods the same words are part of the item's own name.
 */
function readNameAttributes(
	description: SteamDescription,
	hashName: string,
	quality: Quality,
	catalogItem: CatalogItem | undefined
): Pick<
	ItemSpec,
	"australium" | "elevatedStrange" | "festivized" | "killstreak"
> {
	if (catalogItem && !EQUIPMENT_KINDS.has(catalogItem.kind)) {
		return {
			australium: false,
			elevatedStrange: false,
			festivized: false,
			killstreak: 0,
		};
	}
	return {
		australium: AUSTRALIUM.test(hashName),
		elevatedStrange: quality !== "strange" && STRANGE_PREFIX.test(hashName),
		festivized: FESTIVIZED.test(description.name) || FESTIVIZED.test(hashName),
		killstreak: readKillstreak(hashName),
	};
}

/** The optional attributes: unusual effect, paint and craft number. */
function readExtras(
	description: SteamDescription,
	hashName: string,
	catalog: Catalog
): Pick<ItemSpec, "craftNumber" | "effect" | "paint"> & {
	effectName?: string;
} {
	const effectName = lineMatch(description, EFFECT_LINE);
	const effect = effectName && catalog.effectIdByName(effectName);
	const paintName = lineMatch(description, PAINT_LINE);
	const paint = paintName && paintByName(paintName)?.id;
	// Steam writes a craft number after the name ("Bill's Hat #42"); the
	// market name of the same item does not carry it.
	const craftNumber = CRAFT_NUMBER.exec(description.name)?.[1];
	const numbered = craftNumber && !hashName.endsWith(`#${craftNumber}`);
	return {
		...(effect ? { effect, effectName } : {}),
		...(paint ? { paint } : {}),
		...(numbered ? { craftNumber: Number(craftNumber) } : {}),
	};
}

/**
 * The board's item for one Steam asset, or undefined when the asset is not a
 * TF2 item the board can name (no defindex, unknown quality).
 */
export function mapSteamItem(
	asset: SteamAsset,
	description: SteamDescription,
	catalog: Catalog
): OwnedItem | undefined {
	const quality = readQuality(description);
	const hashName = description.market_hash_name ?? description.name;
	const identity = quality && identify(description, hashName, quality, catalog);
	if (!(quality && identity)) {
		return;
	}
	const { catalogItem, defindex } = identity;
	const { effectName, ...extras } = readExtras(description, hashName, catalog);
	const spec: ItemSpec = {
		craftable: lineMatch(description, UNCRAFTABLE_LINE) === undefined,
		defindex,
		quality,
		...readNameAttributes(description, hashName, quality, catalogItem),
		...extras,
	};
	const steamIcon = description.icon_url
		? `${STEAM_ICON_BASE}/${description.icon_url}`
		: "";
	return {
		assetId: asset.assetid,
		classes:
			catalogItem?.classes ??
			TF2_CLASSES.filter((tf2Class) =>
				tagValue(description, "Class").includes(tf2Class)
			),
		iconUrl: catalogItem?.iconUrl ?? steamIcon,
		name: catalogItem
			? specDisplayName(spec, catalogItem.name, effectName)
			: hashName,
		spec,
		tradable: description.tradable === 1,
	};
}
