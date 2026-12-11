import { describe, expect, test } from "bun:test";

import {
	addMerc,
	frontMarks,
	MARK_SPACING,
	nextMercId,
	normalizeFacing,
	placeMerc,
	removeMerc,
	setCameraPath,
	setMap,
	setMercClass,
	setMercClip,
	setMercHeld,
	setMercLoadout,
	setMercPose,
	setMercTeam,
} from "../src/scene-edit";
import {
	MAX_SCENE_MERCS,
	parseScene,
	SCENE_SCHEMA_VERSION,
	type SceneInput,
	STAGE_EXTENT,
} from "../src/scene-schema";

const one: SceneInput = {
	camera: {
		path: [
			{ preset: "wide", t: 0 },
			{ preset: "close-up", subject: "heavy", t: 4 },
		],
	},
	duration: 8,
	mercs: [{ clip: "idle", cls: "heavy", id: "heavy" }],
	schemaVersion: SCENE_SCHEMA_VERSION,
};

function distance(a: readonly number[], b: readonly number[]) {
	return Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[2] ?? 0) - (b[2] ?? 0));
}

describe("nextMercId", () => {
	test("the class's name, then numbered", () => {
		expect(nextMercId(one, "scout")).toBe("scout");
		expect(nextMercId(one, "heavy")).toBe("heavy-2");
		const two = addMerc(one, { cls: "heavy" });
		expect(nextMercId(two, "heavy")).toBe("heavy-3");
	});
});

describe("addMerc", () => {
	test("puts the new merc on a free mark in front, RED, idle", () => {
		const scene = addMerc(one, { cls: "soldier" });
		expect(scene.mercs).toHaveLength(2);
		const [, added] = scene.mercs;
		expect(added).toMatchObject({
			clip: "idle",
			cls: "soldier",
			id: "soldier",
			team: "red",
		});
		expect(distance(added?.position ?? [], [0, 0, 0])).toBeCloseTo(
			MARK_SPACING,
			2
		);
		// In front of the heavy: the half towards the camera.
		expect(added?.position[2]).toBeGreaterThanOrEqual(0);
	});

	test("fills a scene to six, never two on one mark", () => {
		let scene = parseScene(one);
		for (const cls of ["scout", "pyro", "medic", "spy", "sniper"] as const) {
			scene = addMerc(scene, { clip: "proud", cls, team: "blu" });
		}
		expect(scene.mercs).toHaveLength(MAX_SCENE_MERCS);
		for (const [i, a] of scene.mercs.entries()) {
			for (const b of scene.mercs.slice(i + 1)) {
				expect(distance(a.position, b.position)).toBeGreaterThanOrEqual(
					MARK_SPACING - 1e-3
				);
			}
		}
		expect(scene.mercs[5]).toMatchObject({ clip: "proud", team: "blu" });
		expect(() => addMerc(scene, { cls: "engineer" })).toThrow(RangeError);
	});

	test("leaves the scene it was given as it was", () => {
		const before = JSON.stringify(one);
		addMerc(one, { cls: "pyro" });
		expect(JSON.stringify(one)).toBe(before);
	});

	test("front marks go round the subject, 1.1 m apart along each ring", () => {
		const marks = frontMarks([2, -1]);
		expect(marks[0]).toEqual([2, -1]);
		expect(marks[1]?.[0]).toBeCloseTo(2, 5);
		expect(marks[1]?.[1]).toBeCloseTo(-1 + MARK_SPACING, 5);
		for (const mark of marks) {
			expect(mark[1]).toBeGreaterThanOrEqual(-1 - 1e-9);
		}
	});
});

describe("removeMerc", () => {
	test("takes him off and his camera keys frame the whole cast", () => {
		const two = addMerc(one, { cls: "soldier" });
		const scene = removeMerc(two, "heavy");
		expect(scene.mercs.map((merc) => merc.id)).toEqual(["soldier"]);
		expect(scene.camera.path[1]?.subject).toBeUndefined();
		expect(scene.camera.path[1]?.preset).toBe("close-up");
	});

	test("keeps the last merc, and refuses one who is not there", () => {
		expect(removeMerc(one, "heavy").mercs).toHaveLength(1);
		expect(() => removeMerc(one, "nobody")).toThrow();
	});
});

describe("placeMerc", () => {
	test("moves and turns one merc, keeping the rest", () => {
		const two = addMerc(one, { cls: "soldier" });
		const scene = placeMerc(two, "soldier", {
			facing: 1,
			position: [2, 0, -3],
		});
		expect(scene.mercs[1]).toMatchObject({ facing: 1, position: [2, 0, -3] });
		expect(scene.mercs[0]).toEqual(two.mercs[0]);
		const turned = placeMerc(scene, "soldier", { facing: 0.5 });
		expect(turned.mercs[1]?.position).toEqual([2, 0, -3]);
	});

	test("keeps him on the stage and his turn within a circle", () => {
		const scene = placeMerc(one, "heavy", {
			facing: 7,
			position: [STAGE_EXTENT + 20, 0, -STAGE_EXTENT - 1],
		});
		expect(scene.mercs[0]?.position).toEqual([STAGE_EXTENT, 0, -STAGE_EXTENT]);
		expect(scene.mercs[0]?.facing).toBeCloseTo(7 - 2 * Math.PI, 3);
		expect(normalizeFacing(-Math.PI)).toBeCloseTo(Math.PI, 9);
		expect(normalizeFacing(3 * Math.PI)).toBeCloseTo(Math.PI, 9);
	});
});

describe("setMercClip, setMercTeam, setMap", () => {
	test("change one merc's clip or team", () => {
		expect(setMercClip(one, "heavy", "taunt01").mercs[0]?.clip).toBe("taunt01");
		expect(setMercTeam(one, "heavy", "blu").mercs[0]?.team).toBe("blu");
		expect(() => setMercTeam(one, "medic", "blu")).toThrow();
	});

	test("stand the scene in a map and take it out again, marks unchanged", () => {
		const placed = placeMerc(one, "heavy", { position: [1, 0, 2] });
		const inMap = setMap(placed, { id: "ctf_2fort", spot: "bridge" });
		expect(inMap.map).toEqual({ id: "ctf_2fort", spot: "bridge" });
		expect(inMap.mercs[0]?.position).toEqual([1, 0, 2]);
		expect(setMap(inMap, null).map).toBeNull();
	});
});

describe("setMercClass, setMercLoadout, setMercHeld, setMercPose", () => {
	test("another class: new id, stock, idle; camera keys follow him", () => {
		const dressed = setMercPose(
			setMercHeld(
				setMercLoadout(one, "heavy", [{ defindex: 97, slot: "cosmetic" }]),
				"heavy",
				"melee"
			),
			"heavy",
			1.5
		);
		const moved = placeMerc(setMercTeam(dressed, "heavy", "blu"), "heavy", {
			position: [1, 0, 2],
		});
		const scene = setMercClass(moved, "heavy", "medic");
		expect(scene.mercs[0]).toMatchObject({
			clip: "idle",
			cls: "medic",
			freezeAt: null,
			id: "medic",
			loadout: [],
			position: [1, 0, 2],
			team: "blu",
		});
		expect(scene.mercs[0]?.held).toBeUndefined();
		expect(scene.camera.path[1]?.subject).toBe("medic");
		expect(setMercClass(scene, "medic", "medic")).toEqual(scene);
	});

	test("a class already in the cast gets a numbered id", () => {
		const two = addMerc(one, { cls: "soldier" });
		expect(setMercClass(two, "soldier", "heavy").mercs[1]?.id).toBe("heavy-2");
	});

	test("loadout, held weapon and pose of one merc", () => {
		const worn = setMercLoadout(one, "heavy", [
			{ defindex: 424, slot: "primary" },
			{ defindex: 97, paint: 0xb8_38_3b, slot: "cosmetic" },
		]);
		expect(worn.mercs[0]?.loadout).toHaveLength(2);
		expect(setMercHeld(worn, "heavy", "secondary").mercs[0]?.held).toBe(
			"secondary"
		);
		const back = setMercHeld(
			setMercHeld(worn, "heavy", "melee"),
			"heavy",
			null
		);
		expect(back.mercs[0]?.held).toBeUndefined();
		expect(setMercPose(one, "heavy", 1.234_56).mercs[0]?.freezeAt).toBe(1.235);
		expect(setMercPose(one, "heavy", -2).mercs[0]?.freezeAt).toBe(0);
		expect(
			setMercPose(setMercPose(one, "heavy", 2), "heavy", null).mercs[0]
				?.freezeAt
		).toBeNull();
	});
});

describe("setCameraPath", () => {
	test("replaces the path, refusing a subject who is not in the cast", () => {
		const scene = setCameraPath(one, [{ preset: "low-hero", t: 0 }]);
		expect(scene.camera.path).toHaveLength(1);
		expect(scene.camera.path[0]?.preset).toBe("low-hero");
		expect(() =>
			setCameraPath(one, [{ preset: "close-up", subject: "nobody", t: 0 }])
		).toThrow();
	});
});
