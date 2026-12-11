// The MongoDB filters of items/spec-query.ts must agree with specSatisfies,
// the one matching rule of the trading domain. Every pair of a candidate and
// a requirement below is checked both ways: in memory and in a real query.

import { describe, expect, test } from "bun:test";

import type { ItemSpec } from "@party.tf/api-client/trading/item-spec";
import { specSatisfies } from "@party.tf/api-client/trading/match";
import { Post } from "@party.tf/db/models/trading/post.model";

import {
	acceptsFilter,
	satisfiesFilter,
} from "../../src/trading/items/spec-query";
import { setUpTradingDatabase } from "./setup/database";

setUpTradingDatabase();

/** Concrete items, as an inventory import describes them. */
const CANDIDATES: ItemSpec[] = [
	{
		australium: false,
		craftable: true,
		defindex: 378,
		effect: 13,
		elevatedStrange: false,
		festivized: false,
		killstreak: 0,
		quality: "unusual",
	},
	{
		australium: false,
		craftable: true,
		defindex: 378,
		effect: 13,
		elevatedStrange: false,
		festivized: false,
		killstreak: 0,
		paint: 0xb8_38_3b,
		quality: "unusual",
	},
	{
		australium: false,
		craftable: false,
		defindex: 126,
		elevatedStrange: false,
		festivized: false,
		killstreak: 0,
		quality: "unique",
	},
	{
		australium: true,
		craftable: true,
		defindex: 205,
		elevatedStrange: false,
		festivized: false,
		killstreak: 3,
		quality: "strange",
	},
	{
		australium: false,
		craftable: true,
		craftNumber: 42,
		defindex: 126,
		elevatedStrange: false,
		festivized: false,
		killstreak: 0,
		quality: "unique",
	},
];

/** Requirements, as wants, buy orders and filters state them. */
const REQUIREMENTS: ItemSpec[] = [
	{ defindex: 378 },
	{ defindex: 378, quality: "unusual" },
	{ defindex: 378, effect: 13 },
	{ defindex: 378, effect: 14 },
	{ defindex: 378, paint: 0xb8_38_3b },
	{ craftable: true, defindex: 126 },
	{ craftable: false, defindex: 126 },
	{ craftNumber: 42, defindex: 126 },
	{ australium: true, defindex: 205, killstreak: 3 },
	{ australium: false, defindex: 205 },
	{ defindex: 205, quality: "unique" },
];

async function storeAll(specs: ItemSpec[], kind: string) {
	await Post.collection.insertMany(
		specs.map((spec, index) => ({ index, item: { spec }, kind }))
	);
}

async function indexesMatching(filter: Record<string, unknown>, kind: string) {
	const docs = await Post.collection
		.find({ ...filter, kind })
		.project<{ index: number }>({ index: 1 })
		.toArray();
	return docs.map((doc) => doc.index).sort((a, b) => a - b);
}

describe("spec-query agrees with specSatisfies", () => {
	test("satisfiesFilter finds the stored items that meet a requirement", async () => {
		await storeAll(CANDIDATES, "probe-candidate");
		const found = await Promise.all(
			REQUIREMENTS.map((requirement) =>
				indexesMatching(satisfiesFilter("item", requirement), "probe-candidate")
			)
		);
		const expected = REQUIREMENTS.map((requirement) =>
			CANDIDATES.flatMap((candidate, index) =>
				specSatisfies(candidate, requirement) ? [index] : []
			)
		);
		expect(found).toEqual(expected);
	});

	test("acceptsFilter finds the stored requirements a concrete item meets", async () => {
		await storeAll(REQUIREMENTS, "probe-requirement");
		const found = await Promise.all(
			CANDIDATES.map((candidate) =>
				indexesMatching(
					acceptsFilter("item", candidate, "absent"),
					"probe-requirement"
				)
			)
		);
		const expected = CANDIDATES.map((candidate) =>
			REQUIREMENTS.flatMap((requirement, index) =>
				specSatisfies(candidate, requirement) ? [index] : []
			)
		);
		expect(found).toEqual(expected);
	});

	test("an open search filter accepts requirements that fix more attributes", async () => {
		await storeAll(REQUIREMENTS, "probe-requirement");
		const found = await indexesMatching(
			acceptsFilter("item", { defindex: 378 }, "any"),
			"probe-requirement"
		);
		expect(found).toEqual([0, 1, 2, 3, 4]);
	});
});
