import { describe, expect, test } from "bun:test";

import {
	parseScene,
	SCENE_SCHEMA_VERSION,
	type SceneInput,
	sceneSchema,
} from "../src/scene-schema";

const minimal: SceneInput = {
	camera: { path: [{ preset: "three-quarter", t: 0 }] },
	duration: 6,
	mercs: [{ clip: "kazotsky_kick", cls: "heavy", id: "heavy" }],
	schemaVersion: SCENE_SCHEMA_VERSION,
};

describe("sceneSchema", () => {
	test("fills in good defaults", () => {
		const scene = parseScene(minimal);
		expect(scene.lighting).toBe("studio");
		expect(scene.look).toBe("team");
		expect(scene.background.kind).toBe("gradient");
		expect(scene.props).toEqual([]);
		const [merc] = scene.mercs;
		expect(merc).toMatchObject({
			blend: 0.3,
			facing: 0,
			freezeAt: null,
			loadout: [],
			position: [0, 0, 0],
			speed: 1,
			start: 0,
		});
		expect(scene.camera.path[0]?.ease).toBe("smooth");
	});

	test("takes a merc in a saved loadout", () => {
		const scene = parseScene({
			...minimal,
			mercs: [
				{
					clip: "taunt01",
					cls: "soldier",
					held: "melee",
					id: "s1",
					loadout: [
						{ defindex: 18, slot: "primary" },
						{ defindex: 378, paint: 0xb8_38_3b, slot: "cosmetic", unusual: 13 },
					],
				},
			],
		});
		expect(scene.mercs[0]?.loadout).toHaveLength(2);
	});

	test("refuses what is not a scene", () => {
		const bad: unknown[] = [
			{ ...minimal, schemaVersion: 2 },
			{ ...minimal, duration: 0 },
			{ ...minimal, duration: 600 },
			{ ...minimal, mercs: [] },
			{
				...minimal,
				mercs: [{ clip: "Kazotsky Kick!", cls: "heavy", id: "h" }],
			},
			{ ...minimal, mercs: [{ clip: "idle", cls: "civilian", id: "c" }] },
			{
				...minimal,
				mercs: [
					{ clip: "idle", cls: "heavy", id: "same" },
					{ clip: "idle", cls: "scout", id: "same" },
				],
			},
			{ ...minimal, camera: { path: [{ t: 0 }] } },
			{
				...minimal,
				camera: { path: [{ preset: "close-up", subject: "nobody", t: 0 }] },
			},
			{ ...minimal, camera: { path: [] } },
			{
				...minimal,
				camera: {
					path: [
						{ preset: "wide", t: 3 },
						{ preset: "front", t: 1 },
					],
				},
			},
			{ ...minimal, background: { color: "red", kind: "color" } },
			{
				...minimal,
				mercs: [
					{
						clip: "idle",
						cls: "heavy",
						id: "h",
						loadout: [{ defindex: 1, slot: "hat" }],
					},
				],
			},
			{
				...minimal,
				mercs: [{ clip: "idle", cls: "heavy", extra: 1, id: "h" }],
			},
			{
				...minimal,
				props: [{ id: "p", model: "../../etc/passwd x", position: [0, 0, 0] }],
			},
		];
		for (const input of bad) {
			expect(sceneSchema.safeParse(input).success).toBe(false);
		}
	});

	test("a camera key may frame one merc", () => {
		const scene = parseScene({
			...minimal,
			camera: { path: [{ preset: "close-up", subject: "heavy", t: 0 }] },
		});
		expect(scene.camera.path[0]?.subject).toBe("heavy");
	});

	test("a camera key may be placed by hand", () => {
		const scene = parseScene({
			...minimal,
			camera: { path: [{ position: [0, 1.5, 4], t: 0, target: [0, 1, 0] }] },
		});
		expect(scene.camera.path[0]?.position).toEqual([0, 1.5, 4]);
	});

	test("round-trips through JSON", () => {
		const scene = parseScene(minimal);
		expect(parseScene(JSON.parse(JSON.stringify(scene)))).toEqual(scene);
	});
});
