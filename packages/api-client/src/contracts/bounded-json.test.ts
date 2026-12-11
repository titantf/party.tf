import { describe, expect, test } from "bun:test";

import {
	boundedJsonDocument,
	findBoundViolation,
	type JsonBounds,
	jsonByteLength,
	looseJsonObject,
} from "./bounded-json";

const BOUNDS: JsonBounds = {
	maxArrayLength: 3,
	maxBytes: 64,
	maxDepth: 3,
	maxKeyLength: 5,
};

describe("findBoundViolation", () => {
	test("accepts a document inside every bound", () => {
		expect(findBoundViolation({ a: [1, 2, 3], b: { c: "x" } }, BOUNDS)).toBe(
			null
		);
	});

	test("names the bound a document breaks", () => {
		expect(findBoundViolation({ a: { b: { c: {} } } }, BOUNDS)).toContain(
			"deeper"
		);
		expect(findBoundViolation({ a: [1, 2, 3, 4] }, BOUNDS)).toContain("array");
		expect(findBoundViolation({ longkey: 1 }, BOUNDS)).toContain("key");
		expect(findBoundViolation({ a: "x".repeat(80) }, BOUNDS)).toContain(
			"bytes"
		);
	});

	test("counts UTF-8 bytes, not characters", () => {
		expect(jsonByteLength({ a: "é" })).toBe(10);
		// 29 characters, 66 bytes as JSON.
		expect(findBoundViolation({ a: "é".repeat(29) }, BOUNDS)).toContain(
			"bytes"
		);
	});

	test("walks a hostile deep document without recursion", () => {
		let deep: unknown = {};
		for (let level = 0; level < 100_000; level += 1) {
			deep = [deep];
		}
		expect(findBoundViolation(deep, BOUNDS)).toContain("deeper");
	});
});

describe("boundedJsonDocument", () => {
	const schema = boundedJsonDocument(BOUNDS, looseJsonObject());

	test("passes a bounded object to the inner schema", () => {
		expect(schema.parse({ a: [1, null, true] })).toEqual({
			a: [1, null, true],
		});
	});

	test("refuses non-objects and values JSON cannot hold", () => {
		expect(schema.safeParse([1]).success).toBe(false);
		expect(schema.safeParse("text").success).toBe(false);
		expect(schema.safeParse({ a: () => 1 }).success).toBe(false);
	});

	test("refuses an oversized document before the inner schema runs", () => {
		const result = schema.safeParse({ a: [1, 2, 3, 4] });
		expect(result.success).toBe(false);
		expect(result.error?.issues).toHaveLength(1);
	});
});
