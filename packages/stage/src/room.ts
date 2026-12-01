// The room a merc stands in: tone mapping, TF2's loadout light and the blob
// shadow under the feet.

import type * as Three from "three";

import { softDisc } from "./canvas";
import type { StageKit } from "./kit";

/**
 * TF2's look: a warm key, a soft front fill so the face and the gun read,
 * warm bounce from the floor, and rims on both sides that cut the silhouette
 * out of the background. A faint room reflection keeps painted metal (guns,
 * buckles) from going black, as TF2's own cubemaps do. Answers the
 * reflection's texture, for dispose.
 */
export function lightRoom(
	kit: StageKit,
	renderer: Three.WebGLRenderer,
	scene: Three.Scene,
	exposure = 1.2
): Three.Texture {
	const { RoomEnvironment, THREE } = kit;
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = exposure;
	const pmrem = new THREE.PMREMGenerator(renderer);
	const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	pmrem.dispose();
	scene.environment = room;
	scene.environmentIntensity = 0.45;
	scene.add(new THREE.HemisphereLight(0xff_f4_e6, 0x6b_56_46, 1.9));
	const lights: [number, number, [number, number, number]][] = [
		[0xff_e6_c4, 2.6, [-2, 3, 4]], // key
		[0xff_f0_e0, 0.9, [0.6, 1.2, 5]], // front fill
		[0xff_f6_e6, 3.4, [2.5, 2.5, -3]], // warm rim
		[0xdf_e8_ff, 1.6, [-3, 2, -2.5]], // cool rim
	];
	for (const [color, strength, [x, y, z]] of lights) {
		const light = new THREE.DirectionalLight(color, strength);
		light.position.set(x, y, z);
		scene.add(light);
	}
	return room;
}

/** A soft dark blob for under a merc's feet. */
export function shadowTexture(THREE: typeof Three): Three.Texture {
	const texture = new THREE.CanvasTexture(
		softDisc(128, [
			[0, "rgba(10, 6, 4, 0.7)"],
			[0.5, "rgba(10, 6, 4, 0.35)"],
			[1, "rgba(10, 6, 4, 0)"],
		])
	);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

/** The blob shadow as a flat mesh lying on the floor, one unit across. */
export function blobShadow(THREE: typeof Three, texture: Three.Texture) {
	const geometry = new THREE.PlaneGeometry(1, 1);
	const material = new THREE.MeshBasicMaterial({
		depthWrite: false,
		map: texture,
		transparent: true,
	});
	const mesh = new THREE.Mesh(geometry, material);
	mesh.rotation.x = -Math.PI / 2;
	mesh.renderOrder = -1;
	return {
		dispose() {
			mesh.removeFromParent();
			geometry.dispose();
			material.dispose();
			texture.dispose();
		},
		mesh,
	};
}
