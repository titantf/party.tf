import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

import { fakeFont } from "../../test/font";
import { FontFileError, readFontInfo } from "./sfnt";

const TF2_BUILD =
	"E:/SteamLibrary/steamapps/common/Team Fortress 2/tf/resource/tf2build.ttf";

describe("readFontInfo", () => {
	test("reads the family and subfamily of a TrueType file", () => {
		expect(readFontInfo(fakeFont("Party Sans", "Bold"))).toEqual({
			family: "Party Sans",
			format: "ttf",
			subfamily: "Bold",
		});
	});

	test("knows OpenType from its signature", () => {
		expect(readFontInfo(fakeFont("Party Serif", "Regular", "otf")).format).toBe(
			"otf"
		);
	});

	test("refuses what is not a font, cut files and quotes in names", () => {
		expect(() =>
			readFontInfo(new TextEncoder().encode("<html>not a font</html>"))
		).toThrow(FontFileError);
		expect(() => readFontInfo(fakeFont("Cut Short").subarray(0, 40))).toThrow(
			FontFileError
		);
		expect(() => readFontInfo(fakeFont('Say "Hi"'))).toThrow(FontFileError);
		expect(() => readFontInfo(new Uint8Array(4))).toThrow(FontFileError);
	});

	test.skipIf(!existsSync(TF2_BUILD))("reads TF2's own TF2 Build font", () => {
		expect(readFontInfo(new Uint8Array(readFileSync(TF2_BUILD))).family).toBe(
			"TF2 Build"
		);
	});
});
