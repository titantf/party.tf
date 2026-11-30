// The lobby's locker: what your merc is wearing, as a row of item tiles
// under the class's name. The whole row opens that loadout at the lockers.

import { type ClassCatalog, catalogItem, type TfClass } from "@party.tf/stage";
import type { Route } from "next";
import Link from "next/link";

import { ClassCoin, classTitle } from "./classes";
import {
	type Kit,
	SLOT_IDS,
	slotPick,
	starterKit,
	tileItem,
} from "./loadout-kit";
import { ItemTile } from "./parts";

export function LobbyLocker({
	catalog,
	cls,
	href,
	kit,
	name,
}: {
	/** Null while the item list loads; the row then shows the class alone. */
	catalog: ClassCatalog | null;
	cls: TfClass;
	/** Where the lockers open this loadout. */
	href: Route;
	/** Null while the class wears what it walked in with. */
	kit: Kit | null;
	name: string;
}) {
	const worn = catalog ? (kit ?? starterKit(catalog, cls)) : {};
	const items = SLOT_IDS.flatMap((slot) => {
		const pick = slotPick(catalog, worn, slot);
		const entry =
			catalog && pick ? catalogItem(catalog, pick.defindex) : undefined;
		// The bare item: a tile this small has no room for a note.
		return entry ? [{ item: tileItem(entry), slot }] : [];
	});

	return (
		<Link
			aria-label={`Your ${classTitle(cls)}. Open the lockers to change the loadout.`}
			className="pt-locker"
			href={href}
		>
			<ClassCoin cls={cls} />
			<span className="pt-locker__who">
				<b>{classTitle(cls)}</b>
				<small className="pt-cap">{name || "Stock loadout"}</small>
			</span>
			<span className="pt-locker__items">
				{items.map(({ item, slot }) => (
					<ItemTile item={item} key={slot} size={46} />
				))}
			</span>
		</Link>
	);
}
