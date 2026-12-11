// The item catalog read from the asset pipeline's files: the fixture copy, and
// the real assets folder when this machine has it.

import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TF_CLASSES } from "@party.tf/api-client/contracts/common";

import { createFileCatalog } from "../src/catalog/item-catalog";
import { FIXTURE_ASSETS } from "./setup/app";

const REAL_ASSETS = process.env.TF_ASSETS_DIR ?? "E:/party-tf/assets";

describe("file item catalog", () => {
	test("reads slots and styles, and leaves out items a loadout cannot wear", async () => {
		const catalog = createFileCatalog(FIXTURE_ASSETS);
		expect(await catalog.item("scout", 13)).toEqual({
			slot: "primary",
			styles: new Set(),
		});
		expect((await catalog.item("scout", 30_000))?.styles).toEqual(
			new Set([0, 1])
		);
		expect(await catalog.item("scout", 1100)).toBeUndefined();
		expect(await catalog.item("soldier", 13)).toBeUndefined();
	});

	test("knows real unusual effects, and that 0 is not one", async () => {
		const catalog = createFileCatalog(FIXTURE_ASSETS);
		expect(await catalog.hasEffect(13)).toBe(true);
		expect(await catalog.hasEffect(0)).toBe(false);
		expect(await catalog.hasEffect(999)).toBe(false);
	});

	test("a missing class file fails, and is read again once it appears", async () => {
		const dir = await mkdtemp(join(tmpdir(), "party-catalog-"));
		try {
			const catalog = createFileCatalog(dir);
			await expect(catalog.item("scout", 13)).rejects.toThrow(
				"Item catalog file missing"
			);
			await cp(
				join(FIXTURE_ASSETS, "items-scout.json"),
				join(dir, "items-scout.json")
			);
			expect((await catalog.item("scout", 13))?.slot).toBe("primary");
		} finally {
			await rm(dir, { force: true, recursive: true });
		}
	});

	test.skipIf(!existsSync(join(REAL_ASSETS, "items-scout.json")))(
		"the real asset pipeline output parses for every class",
		async () => {
			const catalog = createFileCatalog(REAL_ASSETS);
			// Stock weapons every Scout has.
			expect((await catalog.item("scout", 13))?.slot).toBe("primary");
			expect((await catalog.item("scout", 0))?.slot).toBe("melee");
			// Every class can wear the Ghastly Gibus (defindex 584).
			const gibus = await Promise.all(
				TF_CLASSES.map((tfClass) => catalog.item(tfClass, 584))
			);
			expect(gibus.map((item) => item?.slot)).toEqual(
				TF_CLASSES.map(() => "cosmetic")
			);
			expect(await catalog.hasEffect(13)).toBe(true);
		}
	);
});
