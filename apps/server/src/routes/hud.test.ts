import { describe, expect, test } from "bun:test";

import {
	HUD_LAYOUT_VERSION,
	HUD_PRESETS,
	HUD_SCREENS,
	type ScreenDef,
} from "@party.tf/hud";
import {
	DEFAULT_HUD_BASE_DIR,
	type HudDefaults,
	hudBaseExists,
	readZip,
} from "@party.tf/hud/server";

import { fakeFont } from "../../../../packages/hud/test/font";
import { createHudRoutes, HUD_LIMITS } from "./hud";

const BASE_DIR = process.env.HUD_BASE_DIR ?? DEFAULT_HUD_BASE_DIR;
const hasBase = hudBaseExists(BASE_DIR);
const preset = HUD_PRESETS[0]?.layout;

function postJson(routes: ReturnType<typeof createHudRoutes>, body: string) {
	return routes.request("/compile", {
		body,
		headers: { "content-type": "application/json" },
		method: "POST",
	});
}

function postForm(routes: ReturnType<typeof createHudRoutes>, form: FormData) {
	return routes.request("/compile", { body: form, method: "POST" });
}

describe("HUD routes without a base", () => {
	const routes = createHudRoutes("Z:/no/such/folder");

	test("say the base is missing instead of failing", async () => {
		expect((await routes.request("/catalogue")).status).toBe(503);
		expect((await postJson(routes, JSON.stringify(preset))).status).toBe(503);
	});
});

describe.skipIf(!hasBase)(
	`HUD routes (needs the TF2 HUD base at ${BASE_DIR})`,
	() => {
		const routes = createHudRoutes(BASE_DIR);

		test("GET /catalogue lists the screens with TF2's default positions", async () => {
			const response = await routes.request("/catalogue");
			expect(response.status).toBe(200);
			const body = (await response.json()) as {
				defaults: HudDefaults;
				schemaVersion: number;
				screens: ScreenDef[];
			};
			expect(body.schemaVersion).toBe(HUD_LAYOUT_VERSION);
			expect(body.screens.map((screen) => screen.id)).toEqual(
				HUD_SCREENS.map((screen) => screen.id)
			);
			expect(body.defaults).toMatchObject({
				game: {
					health: { parts: { value: { face: { family: "TF2" } } }, xpos: "0" },
				},
			});
		});

		test("POST /compile with JSON returns the zip of the HUD", async () => {
			const response = await postJson(routes, JSON.stringify(preset));
			expect(response.status).toBe(200);
			expect(response.headers.get("content-type")).toBe("application/zip");
			expect(response.headers.get("content-disposition")).toBe(
				'attachment; filename="tf2-plus-hud.zip"'
			);
			const files = readZip(new Uint8Array(await response.arrayBuffer()));
			expect(files.has("tf2-plus-hud/info.vdf")).toBe(true);
			expect(files.has("tf2-plus-hud/scripts/hudlayout.res")).toBe(true);
		});

		test("an invalid layout gets the reasons back", async () => {
			const response = await postJson(
				routes,
				JSON.stringify({
					name: "x",
					schemaVersion: 1,
					screens: { game: { elements: { jetpack: {} } } },
				})
			);
			expect(response.status).toBe(400);
			const body = (await response.json()) as { issues: { path: string }[] };
			expect(body.issues[0]?.path).toBe("screens.game.elements.jetpack");
			expect((await postJson(routes, "{ not json")).status).toBe(400);
		});

		test("only JSON or multipart is accepted", async () => {
			const response = await routes.request("/compile", {
				body: "layout",
				headers: { "content-type": "text/plain" },
				method: "POST",
			});
			expect(response.status).toBe(415);
		});

		test("sizes are capped", async () => {
			const bigLayout = JSON.stringify({
				...preset,
				padding: "x".repeat(HUD_LIMITS.layoutBytes),
			});
			expect((await postJson(routes, bigLayout)).status).toBe(413);
			const huge = "x".repeat(HUD_LIMITS.bodyBytes + 1);
			expect((await postJson(routes, huge)).status).toBe(413);
			const form = new FormData();
			form.set("layout", JSON.stringify(preset));
			form.set(
				"font:big",
				new File([new Uint8Array(HUD_LIMITS.fontBytes + 1)], "big.ttf")
			);
			expect((await postForm(routes, form)).status).toBe(413);
		});

		test("multipart uploads ship the font in the zip", async () => {
			const layout = {
				fonts: [{ file: "display.ttf", id: "display", kind: "upload" }],
				name: "Fonty",
				schemaVersion: 1,
				screens: {
					game: {
						elements: {
							health: {
								parts: { value: { font: { font: "display", size: 30 } } },
							},
						},
					},
				},
			};
			const form = new FormData();
			form.set("layout", JSON.stringify(layout));
			form.set(
				"font:display",
				new File([fakeFont("Party Display")], "display.ttf")
			);
			const response = await postForm(routes, form);
			expect(response.status).toBe(200);
			const files = readZip(new Uint8Array(await response.arrayBuffer()));
			expect(files.has("fonty-hud/resource/fonts/party_display.ttf")).toBe(
				true
			);

			const stray = new FormData();
			stray.set("layout", JSON.stringify(preset));
			stray.set("font:extra", new File([fakeFont("Extra")], "extra.ttf"));
			expect((await postForm(routes, stray)).status).toBe(422);
			const odd = new FormData();
			odd.set("layout", JSON.stringify(preset));
			odd.set("note", "hello");
			expect((await postForm(routes, odd)).status).toBe(400);
		});
	}
);
