"use client";

// A saved loadout as a snapshot pinned up by its owner: the merc himself in
// what he wears, the items under him, who made it, and how many people kept
// a copy. Pressing the snapshot opens the loadout in Build.

import { catalogItem } from "@party.tf/stage";
import { useEffect, useRef, useState } from "react";

import { ClassCoin, classTitle } from "./classes";
import type { SavedLoadout } from "./example-data";
import { kitPicks, mercSpec, starterKit, tileItem } from "./loadout-kit";
import { type LoadoutLink, readLoadout } from "./loadout-link";
import { Glyph, ItemTile, Who } from "./parts";
import { PORTRAIT_HEIGHT, PORTRAIT_WIDTH, portraitOf } from "./portraits";
import { useCatalog } from "./use-catalog";

/** True once the element has come into view; it stays true after. */
function useSeen(ref: { current: Element | null }): boolean {
	const [seen, setSeen] = useState(false);
	useEffect(() => {
		const node = ref.current;
		if (!node || seen) {
			return;
		}
		const watcher = new IntersectionObserver(([entry]) => {
			if (entry?.isIntersecting) {
				setSeen(true);
			}
		});
		watcher.observe(node);
		return () => watcher.disconnect();
	}, [ref, seen]);
	return seen;
}

export function LoadoutCard({
	loadout,
	onOpen,
}: {
	loadout: SavedLoadout;
	/** Opens the loadout in Build. */
	onOpen: (link: LoadoutLink) => void;
}) {
	const cardRef = useRef<HTMLElement>(null);
	const seen = useSeen(cardRef);
	const { catalog } = useCatalog(loadout.classId);
	const [still, setStill] = useState<string | null>(null);
	const link = readLoadout(loadout.query);
	const kit =
		link && catalog ? (link.kit ?? starterKit(catalog, link.cls)) : null;

	const specKey =
		link && catalog && kit
			? JSON.stringify(mercSpec(catalog, link.cls, kit, link.held, link.effect))
			: "";
	const light = link?.light ?? "studio";
	useEffect(() => {
		if (!(seen && specKey)) {
			return;
		}
		let live = true;
		portraitOf(JSON.parse(specKey), light).then((url) => {
			if (live) {
				setStill(url);
			}
		});
		return () => {
			live = false;
		};
	}, [light, seen, specKey]);

	const items =
		catalog && kit
			? kitPicks(kit).flatMap((pick) => {
					const entry = catalogItem(catalog, pick.defindex);
					return entry?.i ? [tileItem(entry)] : [];
				})
			: [];

	return (
		<article className="pt-card pt-paper" ref={cardRef}>
			<button
				aria-label={`Open ${loadout.name}, ${classTitle(loadout.classId)}`}
				className="pt-card__open"
				disabled={!link}
				onClick={() => link && onOpen({ ...link, name: loadout.name })}
				type="button"
			>
				<span className={still ? "has-still pt-card__photo" : "pt-card__photo"}>
					{still ? (
						// biome-ignore lint/performance/noImgElement: a still drawn in this browser, as a blob address
						<img
							alt=""
							className="pt-card__still"
							height={PORTRAIT_HEIGHT}
							src={still}
							width={PORTRAIT_WIDTH}
						/>
					) : (
						<ClassCoin cls={loadout.classId} />
					)}
				</span>
				<span className="pt-card__items">
					{items.map((item) => (
						<ItemTile item={item} key={item.icon} size={42} />
					))}
				</span>
				<b>{loadout.name}</b>
			</button>
			<div className="pt-card__foot">
				<Who name={loadout.by} />
				<button
					aria-label={`Save ${loadout.name}, ${loadout.saves} saves`}
					className="pt-btn pt-btn--row pt-btn--sm"
					type="button"
				>
					<Glyph name="bookmark" />
					{loadout.saves}
				</button>
			</div>
		</article>
	);
}
