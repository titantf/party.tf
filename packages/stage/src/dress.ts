// Dresses a class model in TF2 items: hats, miscs and weapons, each loaded
// from its own small GLB and bound to the class's own skeleton the way TF2
// bonemerges items, so they follow the pose and the breathing.

import type * as Three from "three";

import { itemModelUrl } from "./assets";
import { paintItem } from "./materials";
import type { TeamSkin } from "./team-skins";
import { disposeTree, eachBone, findUp, skinnedMeshes } from "./tree";

/** One item to put on, by its TF2 model path. */
export interface StageItem {
	/** Body groups of the class model this item hides, such as "hat". */
	hide?: readonly string[];
	/** TF2 model path under models/ without .mdl, such as
	 * "player/items/soldier/soldier_hat". */
	model: string;
	/** Paint colour as 0xRRGGBB, for paintable items. */
	paint?: number;
}

/** Marks a mesh as an item, not part of the class's body. */
export const ITEM_MARK = "stageItem";

const REST_KEY = "stageRestPose";

/** The class model's own bones by name, noted before any item is put on,
 * so an item's bones of the same name never stand in for them. */
interface RestPose {
	bones: Map<string, Three.Bone>;
}

/**
 * Notes the class model's own skeleton: each bone by name, the first of a
 * name winning. Call it right after the model loads, before putOn adds
 * item bones of the same names.
 */
export function noteRestPose(merc: Three.Object3D) {
	const bones = new Map<string, Three.Bone>();
	eachBone(merc, (bone) => {
		if (!bones.has(bone.name)) {
			bones.set(bone.name, bone);
		}
	});
	merc.userData[REST_KEY] = { bones } satisfies RestPose;
}

function restPose(merc: Three.Object3D): RestPose {
	if (!merc.userData[REST_KEY]) {
		noteRestPose(merc);
	}
	return merc.userData[REST_KEY] as RestPose;
}

/** The class's bones an item follows: the body, and the held weapon's root.
 * Other bones of the same name (the stock weapon's own parts, such as
 * weapon_bone_1) belong to another model. */
function followsMerc(name: string): boolean {
	return (
		name.startsWith("bip_") ||
		name === "weapon_bone" ||
		name === "weapon_bone_L"
	);
}

function fallbackBone(
	pose: RestPose,
	item: Three.Object3D
): string | undefined {
	if (item.getObjectByName("weapon_bone") && pose.bones.has("weapon_bone")) {
		return "weapon_bone";
	}
	if (pose.bones.has("bip_pelvis")) {
		return "bip_pelvis";
	}
	return pose.bones.keys().next().value;
}

/**
 * The bind inverse for one of an item's bones once the class's bone `name`
 * carries it. Every bone uses its own matrix: some items' bones rest away
 * from their bind pose, so no one bone can stand for all.
 */
function carriedInverse(
	item: Three.Object3D,
	bone: Three.Bone,
	own: Three.Matrix4,
	name: string
): Three.Matrix4 {
	if (bone.name === name) {
		return own.clone();
	}
	// Not above it (a loose bone given to the gun or the pelvis): the item's
	// own bone of that name, if it has one, by the rest pose.
	const carrier =
		findUp(bone.parent, (at) => at.name === name) ?? item.getObjectByName(name);
	if (!carrier) {
		return own.clone();
	}
	return carrier.matrixWorld
		.clone()
		.invert()
		.multiply(bone.matrixWorld)
		.multiply(own);
}

/**
 * Binds every skinned mesh of an item to the class's bones of the same name,
 * the way TF2 bonemerges. Each vertex sits on the item's own bone by the
 * item's rest pose, and the class's bone of that name carries it. A bone the
 * class lacks (a jiggle bone, a gun's moving part) rides along with the
 * nearest bone above it that the class has.
 */
function bonemerge(
	THREE: typeof Three,
	merc: Three.Object3D,
	pose: RestPose,
	item: Three.Object3D
): Three.SkinnedMesh[] {
	item.updateMatrixWorld(true);
	// A loose bone (a weapon's stat clock) rides the gun if the item is one.
	const fallback = fallbackBone(pose, item);
	const carrierName = (bone: Three.Bone): string | undefined =>
		findUp(bone, (at) => followsMerc(at.name) && pose.bones.has(at.name))
			?.name ?? fallback;
	const placed: Three.SkinnedMesh[] = [];
	for (const mesh of skinnedMeshes(item)) {
		const { boneInverses, bones } = mesh.skeleton;
		const names = bones.map(carrierName);
		if (bones.length === 0 || names.some((name) => !name)) {
			continue;
		}
		const carried = names.map(
			(name) => pose.bones.get(name as string) as Three.Bone
		);
		const inverses = bones.map((bone, index) =>
			carriedInverse(
				item,
				bone,
				boneInverses[index] as Three.Matrix4,
				names[index] as string
			)
		);
		mesh.bind(new THREE.Skeleton(carried, inverses), new THREE.Matrix4());
		mesh.frustumCulled = false;
		mesh.userData[ITEM_MARK] = true;
		placed.push(mesh);
	}
	for (const mesh of placed) {
		merc.add(mesh);
	}
	return placed;
}

export interface Dressed {
	/** Takes everything put on back off, and frees it. */
	undress: () => void;
}

/**
 * Loads the items' models and puts them on the class model, in the team's
 * skin when `skin` is given (BLU; RED is the models' own). Body groups the
 * items hide are hidden. Answers once every model is on; a model that fails
 * to load is left off.
 */
export async function putOn(
	THREE: typeof Three,
	load: (url: string) => Promise<{ scene: Three.Object3D }>,
	base: string,
	merc: Three.Object3D,
	items: readonly StageItem[],
	skin: TeamSkin | null = null
): Promise<Dressed> {
	const hidden: Three.Object3D[] = [];
	const hide = new Set(items.flatMap((item) => item.hide ?? []));
	merc.traverse((child) => {
		const group = child.userData.bodygroup;
		if (typeof group === "string" && hide.has(group) && child.visible) {
			child.visible = false;
			hidden.push(child);
		}
	});
	const added: Three.Object3D[] = [];
	const pose = restPose(merc);
	await Promise.all(
		items.map(async (item) => {
			if (!item.model) {
				return;
			}
			try {
				const gltf = await load(itemModelUrl(base, item.model));
				await skin?.wearItem(gltf.scene);
				paintItem(THREE, gltf.scene, item.paint);
				added.push(...bonemerge(THREE, merc, pose, gltf.scene));
			} catch {
				// Left off: the merc still stands.
			}
		})
	);
	return {
		undress() {
			for (const child of hidden) {
				child.visible = true;
			}
			for (const mesh of added) {
				mesh.removeFromParent();
				disposeTree(THREE, mesh);
			}
		},
	};
}
