"use client";

// The backpack of the Loadouts screen: everything from the TF2 catalog that
// fits the open slot, with a search, and paint and style for the item worn.

import type { CatalogEntry, ItemPick } from "@party.tf/stage";
import { useState } from "react";

import {
	isWeaponSlot,
	type PoolItem,
	type SlotId,
	searchPool,
	tileItem,
} from "./loadout-kit";
import { PAINTS, paintCss } from "./paints";
import { ItemTile } from "./parts";
import type { CatalogState } from "./use-catalog";

/** Items shown at first, and added by each "Show more". */
const PAGE = 48;

function Paints({
	onPaint,
	paint,
}: {
	onPaint: (paint: number | undefined) => void;
	paint: number | undefined;
}) {
	const worn = PAINTS.find((entry) => entry.color === paint);
	return (
		<div className="pt-lo__option">
			<span>
				Paint
				<small>{worn?.name ?? "None"}</small>
			</span>
			<div className="pt-lo__paints">
				<button
					aria-label="No paint"
					aria-pressed={paint === undefined}
					className="pt-lo__paint pt-lo__paint--none"
					onClick={() => onPaint(undefined)}
					title="No paint"
					type="button"
				/>
				{PAINTS.map((entry) => (
					<button
						aria-label={entry.name}
						aria-pressed={entry.color === paint}
						className="pt-lo__paint"
						key={entry.color}
						onClick={() => onPaint(entry.color)}
						style={{ background: paintCss(entry.color) }}
						title={entry.name}
						type="button"
					/>
				))}
			</div>
		</div>
	);
}

function Styles({
	entry,
	onStyle,
	style,
}: {
	entry: CatalogEntry;
	onStyle: (style: number | undefined) => void;
	style: number | undefined;
}) {
	const ids = Object.keys(entry.st ?? {}).map(Number);
	if (ids.length === 0) {
		return null;
	}
	return (
		<div className="pt-lo__option">
			<span>Style</span>
			<div className="pt-picks">
				<button
					aria-pressed={style === undefined}
					className={style === undefined ? "is-on" : ""}
					onClick={() => onStyle(undefined)}
					type="button"
				>
					Default
				</button>
				{ids.map((id) => (
					<button
						aria-pressed={id === style}
						className={id === style ? "is-on" : ""}
						key={id}
						onClick={() => onStyle(id)}
						type="button"
					>
						Style {id + 1}
					</button>
				))}
			</div>
		</div>
	);
}

/** What the backpack says while it has nothing to show. */
const EMPTY: Readonly<
	Record<CatalogState["state"], { note: string; title: string }>
> = {
	failed: {
		note: "The item list did not load. Reload the page to try again.",
		title: "The locker is stuck",
	},
	loading: { note: "", title: "Opening the locker" },
	ready: {
		note: "Try fewer words. The search looks at item names only.",
		title: "Nothing by that name",
	},
};

export function LoadoutPack({
	className,
	catalog,
	onPick,
	pick,
	pool,
	slot,
	slotName,
}: {
	catalog: CatalogState;
	/** The class's name, as the heading says it. */
	className: string;
	/** Puts an item in the open slot, or empties it. */
	onPick: (pick: ItemPick | undefined) => void;
	/** What the open slot holds now. */
	pick: ItemPick | undefined;
	pool: readonly PoolItem[];
	slot: SlotId;
	slotName: string;
}) {
	const [search, setSearch] = useState("");
	const [shown, setShown] = useState(PAGE);
	const found = searchPool(pool, search);
	const worn = pick ? catalog.catalog?.items[String(pick.defindex)] : undefined;
	const cosmetic = !isWeaponSlot(slot);

	return (
		<div className="pt-lo__pack pt-panel">
			<h2 className="pt-panel__head">
				{slotName} for {className}
				<small>
					{found.length.toLocaleString("en")}{" "}
					{found.length === 1 ? "item" : "items"}
				</small>
			</h2>
			<div className="pt-lo__find">
				<input
					aria-label={`Search ${slotName} items`}
					className="pt-input"
					onChange={(event) => {
						setSearch(event.target.value);
						setShown(PAGE);
					}}
					placeholder="Search by name, like Team Captain"
					type="search"
					value={search}
				/>
				{cosmetic && pick ? (
					<button
						className="pt-btn pt-btn--row pt-btn--sm"
						onClick={() => onPick(undefined)}
						type="button"
					>
						Take it off
					</button>
				) : null}
			</div>

			{pick && worn ? (
				<div className="pt-lo__options">
					{cosmetic ? (
						<Paints
							onPaint={(paint) => onPick({ ...pick, paint })}
							paint={pick.paint}
						/>
					) : null}
					<Styles
						entry={worn}
						onStyle={(style) => onPick({ ...pick, style })}
						style={pick.style}
					/>
				</div>
			) : null}

			{catalog.state === "ready" && found.length > 0 ? (
				<div className="pt-lo__grid">
					{found.slice(0, shown).map(({ defindex, entry }) => {
						const on = pick?.defindex === defindex;
						return (
							<button
								aria-pressed={on}
								className={on ? "is-on pt-lo__pick" : "pt-lo__pick"}
								key={defindex}
								onClick={() => onPick({ defindex })}
								type="button"
							>
								<ItemTile item={tileItem(entry)} />
								<span className="pt-q-unique">{entry.n}</span>
							</button>
						);
					})}
				</div>
			) : (
				<p className="pt-empty">
					<strong>{EMPTY[catalog.state].title}</strong>
					<small>{EMPTY[catalog.state].note}</small>
				</p>
			)}
			{found.length > shown ? (
				<button
					className="pt-btn pt-btn--row pt-lo__more"
					onClick={() => setShown(shown + PAGE)}
					type="button"
				>
					Show {Math.min(PAGE, found.length - shown)} more
				</button>
			) : null}
		</div>
	);
}
