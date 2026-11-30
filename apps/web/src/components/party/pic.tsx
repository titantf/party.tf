// Every picture on party.tf is one of three kinds of static art, each with a
// fixed size. CSS sets the shown size; width and height here only give the
// browser the shape before the file arrives, so nothing jumps.

import Image from "next/image";

const SIZES = {
	class: [512, 384],
	item: [256, 256],
	map: [1280, 720],
} as const;

export type PicKind = keyof typeof SIZES;

export function Pic({
	alt = "",
	className,
	eager = false,
	kind,
	src,
}: {
	alt?: string;
	className?: string;
	eager?: boolean;
	kind: PicKind;
	src: string;
}) {
	const [width, height] = SIZES[kind];
	return (
		<Image
			alt={alt}
			className={className}
			height={height}
			loading={eager ? "eager" : "lazy"}
			src={src}
			unoptimized
			width={width}
		/>
	);
}
