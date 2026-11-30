"use client";

// The Outpost: open trades in one list, the way TF2 Outpost showed them,
// with the search on the left and a price check on the right that lists
// standing buy and sell orders for one item. Items for items, never cash.

import { useState } from "react";

import { useBookmarks } from "./bookmarks";
import { TRADES, type Trade } from "./example-data";
import { type Item, ItemTile, itemTitle, Picks, Subtabs, Who } from "./parts";
import { TradeBox } from "./trade-box";
import { CLASSIFIEDS, type Order, QUALITY_FILTERS } from "./trade-data";

type Filter = (typeof QUALITY_FILTERS)[number];

const QUALITY_OPTIONS = QUALITY_FILTERS.map((name) => ({ id: name, name }));

/** Which side of a trade the search looks at, as Outpost's search did. */
const SIDES = [
	{ id: "any", name: "Any" },
	{ id: "has", name: "Has" },
	{ id: "wants", name: "Wants" },
] as const;

type Side = (typeof SIDES)[number]["id"];
type Tab = "open" | "bookmarks" | "done";

interface Search {
	filter: Filter;
	query: string;
	side: Side;
}

function matches(trade: Trade, search: Search): boolean {
	const sides = {
		any: [...trade.has, ...trade.wants],
		has: trade.has,
		wants: trade.wants,
	};
	const items = sides[search.side];
	if (
		search.filter !== "All" &&
		!items.some((item) => item.quality === search.filter.toLowerCase())
	) {
		return false;
	}
	const needle = search.query.trim().toLowerCase();
	if (!needle) {
		return true;
	}
	return (
		items.some((item) => itemTitle(item).toLowerCase().includes(needle)) ||
		(search.side === "any" && trade.notes.toLowerCase().includes(needle))
	);
}

function Orders({
	orders,
	title,
}: {
	orders: readonly Order[];
	title: string;
}) {
	return (
		<div className="pt-price__side">
			<h3>
				{title}
				<small>{orders.length}</small>
			</h3>
			{orders.length === 0 ? (
				<p className="pt-price__none">No orders yet.</p>
			) : (
				<ul>
					{orders.map((order) => (
						<li key={order.by}>
							<Who name={order.by} />
							<b>{order.price}</b>
							<small>{order.when}</small>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function PriceCheck({ item }: { item: Item }) {
	const classified = CLASSIFIEDS.find((entry) => entry.item.icon === item.icon);
	return (
		<aside className="pt-panel pt-price pt-scroll pt-side">
			<h2 className="pt-panel__head">Price check</h2>
			<div className="pt-price__item">
				<ItemTile item={item} size={84} />
				<div>
					<b className={`pt-q-${item.quality}`}>{itemTitle(item)}</b>
					<span>
						{classified ? `Usually ${classified.usual}` : "No recent trades"}
					</span>
				</div>
			</div>
			<Orders orders={classified?.sell ?? []} title="Selling" />
			<Orders orders={classified?.buy ?? []} title="Buying" />
			<div className="pt-price__actions">
				<button className="pt-btn pt-btn--sm" type="button">
					Buy order
				</button>
				<button className="pt-btn pt-btn--sm" type="button">
					Sell order
				</button>
			</div>
		</aside>
	);
}

/** Trades that are done: one line each, stamped. */
function Done({ trades }: { trades: readonly Trade[] }) {
	return (
		<ul className="pt-op__list pt-rows pt-scroll">
			{trades.map((trade) => (
				<li key={trade.id}>
					<div className="pt-row">
						<ItemTile item={trade.has[0]} size={52} />
						<span className="pt-row__name">
							{itemTitle(trade.has[0])}
							<small>
								for {itemTitle(trade.wants[0])}, {trade.by}
							</small>
						</span>
						<span className="pt-stamp">Traded</span>
					</div>
				</li>
			))}
		</ul>
	);
}

export function OutpostView() {
	const [tab, setTab] = useState<Tab>("open");
	const [search, setSearch] = useState<Search>({
		filter: "All",
		query: "",
		side: "any",
	});
	const [picked, setPicked] = useState<Item>(CLASSIFIEDS[0].item);
	const bookmarks = useBookmarks();

	const found = TRADES.filter((trade) => matches(trade, search));
	const shown =
		tab === "bookmarks"
			? found.filter((trade) => bookmarks.ids.includes(trade.id))
			: found;
	const kept = bookmarks.ids.length;
	const tabs: readonly { id: Tab; name: string }[] = [
		{ id: "open", name: "Open trades" },
		{ id: "bookmarks", name: kept > 0 ? `Bookmarks ${kept}` : "Bookmarks" },
		{ id: "done", name: "Recently done" },
	];
	const nothing =
		tab === "bookmarks" && kept === 0
			? "No bookmarks yet"
			: "No trades for that";

	return (
		<div className="pt-view">
			<Subtabs at={tab} note="Example data" onPick={setTab} tabs={tabs} />
			<section className="pt-op">
				<aside className="pt-panel pt-scroll pt-side">
					<button className="pt-btn pt-btn--tool" type="button">
						Post a trade
					</button>
					<input
						aria-label="Search trades"
						className="pt-input"
						onChange={(event) =>
							setSearch({ ...search, query: event.target.value })
						}
						placeholder="Search items"
						type="search"
						value={search.query}
					/>
					<Picks
						at={search.side}
						className="pt-op__filters pt-op__sides"
						label="Search in"
						onPick={(side) => setSearch({ ...search, side })}
						options={SIDES}
					/>
					<Picks
						at={search.filter}
						className="pt-op__filters"
						label="Quality"
						onPick={(filter) => setSearch({ ...search, filter })}
						options={QUALITY_OPTIONS}
					/>
					<p className="pt-cap pt-op__rule">Items for items. Never cash.</p>
				</aside>

				{tab === "done" ? (
					<Done trades={TRADES.slice(0, 3)} />
				) : (
					<div className="pt-op__list pt-scroll">
						{shown.length === 0 ? (
							<p className="pt-empty">
								<strong>{nothing}</strong>
							</p>
						) : (
							shown.map((trade) => (
								<TradeBox
									bookmarked={bookmarks.ids.includes(trade.id)}
									key={trade.id}
									onBookmark={() => bookmarks.toggle(trade.id)}
									onItem={setPicked}
									trade={trade}
								/>
							))
						)}
					</div>
				)}

				<PriceCheck item={picked} />
			</section>
		</div>
	);
}
