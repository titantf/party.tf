// Editing a scene document by hand: add a merc on a free mark, take one
// away, move or turn him, change his class, loadout, held weapon, clip,
// pose or team, set the camera path, stand the scene in a map.
// Plain data in and out, no three.js, so a screen can keep the scene in its
// own state and hand it to the stage. Each answers a new, valid document
// (every default filled in); the one given is left as it was.

import type { TfClass } from "@party.tf/tf-equipped";

import type { HeldSlot } from "./classes";
import {
	type LoadoutItem,
	MAX_SCENE_MERCS,
	parseScene,
	type SceneDoc,
	type SceneInput,
	type SceneMap,
	type SceneMerc,
	STAGE_EXTENT,
} from "./scene-schema";
import type { TeamId } from "./team";

/** How far apart a new merc stands from everyone, in metres. */
export const MARK_SPACING = 1.1;
/** How many rings of marks a new merc is looked for on. */
const RINGS = 4;
/** A clip every class has: the class model's own idle. */
const DEFAULT_CLIP = "idle";

export interface NewMerc {
	/** The clip he plays; the class's idle when left out. */
	clip?: string;
	cls: TfClass;
	/** RED when left out. */
	team?: TeamId;
}

/** An id for a new merc of this class that no merc of the scene has:
 * "heavy", then "heavy-2", "heavy-3"... */
export function nextMercId(
	doc: { mercs: readonly { id: string }[] },
	cls: TfClass
): string {
	const taken = new Set(doc.mercs.map((merc) => merc.id));
	if (!taken.has(cls)) {
		return cls;
	}
	let n = 2;
	while (taken.has(`${cls}-${n}`)) {
		n += 1;
	}
	return `${cls}-${n}`;
}

/** Where the camera looks: the first key's subject merc, or the cast's
 * middle when the first key frames everyone. */
function subjectMark(scene: SceneDoc): [number, number] {
	const subject = scene.camera.path[0]?.subject;
	const one = scene.mercs.find((merc) => merc.id === subject);
	const marks = one ? [one] : scene.mercs;
	let x = 0;
	let z = 0;
	for (const merc of marks) {
		x += merc.position[0];
		z += merc.position[2];
	}
	return [x / marks.length, z / marks.length];
}

/**
 * Free marks in front of the subject: the subject's own spot, then rings
 * of MARK_SPACING, 2 x MARK_SPACING... around it, each over the front half
 * circle (towards +z, where the camera stands): straight in front first,
 * then out to either side, MARK_SPACING apart along the arc.
 */
export function frontMarks(center: [number, number]): [number, number][] {
	const marks: [number, number][] = [center];
	for (let ring = 1; ring <= RINGS; ring += 1) {
		const radius = ring * MARK_SPACING;
		const step = MARK_SPACING / radius;
		const angles = [0];
		for (let angle = step; angle <= Math.PI / 2 + 1e-9; angle += step) {
			angles.push(angle, -angle);
		}
		for (const angle of angles) {
			marks.push([
				center[0] + Math.sin(angle) * radius,
				center[1] + Math.cos(angle) * radius,
			]);
		}
	}
	return marks;
}

function isFree(mark: [number, number], mercs: readonly SceneMerc[]) {
	return mercs.every(
		(merc) =>
			Math.hypot(merc.position[0] - mark[0], merc.position[2] - mark[1]) >=
			MARK_SPACING - 1e-6
	);
}

function round(value: number): number {
	return Math.round(value * 1000) / 1000;
}

/** A merc of this class added on the first free mark in front of the
 * camera's subject, facing the front. Throws when the scene is full. */
export function addMerc(doc: SceneInput, merc: NewMerc): SceneDoc {
	const scene = parseScene(doc);
	if (scene.mercs.length >= MAX_SCENE_MERCS) {
		throw new RangeError(`A scene has at most ${MAX_SCENE_MERCS} mercs`);
	}
	const marks = frontMarks(subjectMark(scene));
	const mark =
		marks.find((candidate) => isFree(candidate, scene.mercs)) ??
		(marks.at(-1) as [number, number]);
	return parseScene({
		...scene,
		mercs: [
			...scene.mercs,
			{
				clip: merc.clip ?? DEFAULT_CLIP,
				cls: merc.cls,
				id: nextMercId(scene, merc.cls),
				position: [round(mark[0]), 0, round(mark[1])],
				team: merc.team ?? "red",
			},
		],
	});
}

function needMerc(scene: SceneDoc, id: string): SceneMerc {
	const merc = scene.mercs.find((entry) => entry.id === id);
	if (!merc) {
		throw new Error(`The scene has no merc "${id}"`);
	}
	return merc;
}

/** The scene with one merc changed by `change`. */
function withMerc(
	doc: SceneInput,
	id: string,
	change: (merc: SceneMerc) => SceneMerc
): SceneDoc {
	const scene = parseScene(doc);
	needMerc(scene, id);
	return parseScene({
		...scene,
		mercs: scene.mercs.map((merc) => (merc.id === id ? change(merc) : merc)),
	});
}

/** The scene without that merc. Camera keys that framed him frame the
 * whole cast instead. A scene keeps at least one merc: taking away the last
 * one answers the scene as it was. */
export function removeMerc(doc: SceneInput, id: string): SceneDoc {
	const scene = parseScene(doc);
	needMerc(scene, id);
	if (scene.mercs.length === 1) {
		return scene;
	}
	return parseScene({
		...scene,
		camera: {
			path: scene.camera.path.map(({ subject, ...key }) =>
				subject === id ? key : { ...key, subject }
			),
		},
		mercs: scene.mercs.filter((merc) => merc.id !== id),
	});
}

function clampToStage(value: number): number {
	return Math.min(STAGE_EXTENT, Math.max(-STAGE_EXTENT, value));
}

/** A turn as radians in (-pi, pi]. */
export function normalizeFacing(facing: number): number {
	const turned = facing % (2 * Math.PI);
	if (turned > Math.PI) {
		return turned - 2 * Math.PI;
	}
	return turned <= -Math.PI ? turned + 2 * Math.PI : turned;
}

/** That merc moved (kept on the stage) and turned. */
export function placeMerc(
	doc: SceneInput,
	id: string,
	place: { facing?: number; position?: readonly [number, number, number] }
): SceneDoc {
	return withMerc(doc, id, (merc) => ({
		...merc,
		facing:
			place.facing === undefined
				? merc.facing
				: round(normalizeFacing(place.facing)),
		position: place.position
			? (place.position.map((value) => round(clampToStage(value))) as [
					number,
					number,
					number,
				])
			: merc.position,
	}));
}

/** That merc playing another clip. */
export function setMercClip(
	doc: SceneInput,
	id: string,
	clip: string
): SceneDoc {
	return withMerc(doc, id, (merc) => ({ ...merc, clip }));
}

/** That merc on another team. */
export function setMercTeam(
	doc: SceneInput,
	id: string,
	team: TeamId
): SceneDoc {
	return withMerc(doc, id, (merc) => ({ ...merc, team }));
}

/** That merc holding his clip still at this second of it (a pose), or
 * playing it (null). */
export function setMercPose(
	doc: SceneInput,
	id: string,
	freezeAt: number | null
): SceneDoc {
	return withMerc(doc, id, (merc) => ({
		...merc,
		freezeAt: freezeAt === null ? null : round(Math.max(0, freezeAt)),
	}));
}

/** That merc wearing these items; empty weapon slots are stock. */
export function setMercLoadout(
	doc: SceneInput,
	id: string,
	loadout: readonly LoadoutItem[]
): SceneDoc {
	return withMerc(doc, id, (merc) => ({ ...merc, loadout: [...loadout] }));
}

/** That merc with this weapon slot in his hands, or the loadout's own pick
 * (null). */
export function setMercHeld(
	doc: SceneInput,
	id: string,
	held: HeldSlot | null
): SceneDoc {
	return withMerc(doc, id, ({ held: _held, ...merc }) =>
		held === null ? merc : { ...merc, held }
	);
}

/**
 * That merc as another class: an id of the new class, in stock, on the
 * class's idle, playing it. His mark, team and timing stay; camera keys
 * that framed him frame him under his new id.
 */
export function setMercClass(
	doc: SceneInput,
	id: string,
	cls: TfClass
): SceneDoc {
	const scene = parseScene(doc);
	const merc = needMerc(scene, id);
	if (merc.cls === cls) {
		return scene;
	}
	const others = scene.mercs.filter((entry) => entry.id !== id);
	const renamed = nextMercId({ mercs: others }, cls);
	// The held weapon and loop were the old class's and the old clip's.
	const { held: _held, loop: _loop, ...kept } = merc;
	return parseScene({
		...scene,
		camera: {
			path: scene.camera.path.map((key) =>
				key.subject === id ? { ...key, subject: renamed } : key
			),
		},
		mercs: scene.mercs.map((entry) =>
			entry.id === id
				? {
						...kept,
						clip: DEFAULT_CLIP,
						cls,
						freezeAt: null,
						id: renamed,
						loadout: [],
					}
				: entry
		),
	});
}

/** The scene with another camera path; subjects must be mercs of it. */
export function setCameraPath(
	doc: SceneInput,
	path: SceneInput["camera"]["path"]
): SceneDoc {
	return parseScene({ ...parseScene(doc), camera: { path } });
}

/** The scene standing in a map at a spot, or in no map. Mercs keep their
 * marks: they are relative to the spot. */
export function setMap(doc: SceneInput, map: SceneMap | null): SceneDoc {
	return parseScene({ ...parseScene(doc), map });
}
