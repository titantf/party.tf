// TEST ONLY: TF2 items as Steam's inventory endpoint describes them, for the
// fake Steam backpacks. Names and description lines follow Steam's English
// text.

import type { FakeItem } from "./fake-steam";

const UNUSUAL = 5;
const STRANGE = 11;

export function scattergun(
	assetId: string,
	extra: Partial<FakeItem> = {}
): FakeItem {
	return { assetId, defindex: 13, name: "Scattergun", ...extra };
}

/** An Unusual Team Captain with an effect and optionally a paint. */
export function unusualCaptain(
	assetId: string,
	effect = "Burning Flames",
	paint?: string
): FakeItem {
	return {
		assetId,
		defindex: 378,
		lines: [
			`★ Unusual Effect: ${effect}`,
			...(paint ? [`Paint Color: ${paint}`] : []),
		],
		marketHashName: "Unusual Team Captain",
		name: "Unusual Team Captain",
		quality: UNUSUAL,
	};
}

/** A Strange Professional Killstreak Australium Rocket Launcher. */
export function australiumRocketLauncher(assetId: string): FakeItem {
	const name = "Strange Professional Killstreak Australium Rocket Launcher";
	return {
		assetId,
		defindex: 205,
		lines: [
			"Killstreaks Active",
			"Sheen: Team Shine",
			"Killstreaker: Fire Horns",
		],
		marketHashName: name,
		name,
		quality: STRANGE,
	};
}

/** A craft-numbered Bill's Hat: Steam writes the number after the name only. */
export function numberedBillsHat(
	assetId: string,
	craftNumber: number
): FakeItem {
	return {
		assetId,
		defindex: 126,
		marketHashName: "Bill's Hat",
		name: `Bill's Hat #${craftNumber}`,
	};
}
