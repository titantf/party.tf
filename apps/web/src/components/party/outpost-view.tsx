"use client";

// The Outpost: open trades in one list, the way TF2 Outpost showed them,
// with the search on the left and a price check on the right that lists
// standing buy and sell orders for one item. Items for items, never cash.

import { useState } from "react";

import { TRADES, type Trade } from "./example-data";
import { type Item, ItemTile, itemTitle, Subtabs, Who } from "./parts";
import { TradeBox } from "./trade-box";
import { CLASSIFIEDS, type Order, QUALITY_FILTERS } from "./trade-data";

type Filter = (typeof QUALITY_FILTERS)[number];

const TABS = [
	{ id: "open", name: "Open trades" },
	{ id: "done", name: "Recently done" },
] as const;

function matches(trade: Trade, filter: Filter, query: string): boolean {
	const items = [...trade.has, ...trade.wants];
	if (
		filter !== "All" &&
		!items.some((item) => item.quality === filter.toLowerCase())
	) {
		return false;
	}
	const needle = query.trim().toLowerCase();
	if (!needle) {
		return true;
	}
	return (
		items.some((item) => itemTitle(item).toLowerCase().includes(needle)) ||
		trade.notes.toLowerCase().includes(needle)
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
		<aside className="pt-panel pt-price pt-scroll">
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

export function OutpostView() {
	const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("open");
	const [filter, setFilter] = useState<Filter>("All");
	const [query, setQuery] = useState("");
	const [picked, setPicked] = useState<Item>(CLASSIFIEDS[0].item);
	const trades = TRADES.filter((trade) => matches(trade, filter, query));

	return (
		<div className="pt-view">
			<Subtabs at={tab} note="Example data" onPick={setTab} tabs={TABS} />
			<section className="pt-op">
				<aside className="pt-op__find pt-panel pt-scroll">
					<button className="pt-btn pt-btn--tool" type="button">
						Post a trade
					</button>
					<label className="pt-field">
						<span>Search</span>
						<input
							className="pt-input"
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Team Captain"
							type="search"
							value={query}
						/>
					</label>
					<fieldset className="pt-field">
						<legend>Quality</legend>
						<div className="pt-op__filters pt-picks">
							{QUALITY_FILTERS.map((entry) => (
								<button
									aria-pressed={entry === filter}
									className={entry === filter ? "is-on" : ""}
									key={entry}
									onClick={() => setFilter(entry)}
									type="button"
								>
									{entry}
								</button>
							))}
						</div>
					</fieldset>
					<p className="pt-op__rule">Items for items. Never cash.</p>
				</aside>

				{tab === "open" ? (
					<div className="pt-op__list pt-scroll">
						{trades.length === 0 ? (
							<p className="pt-empty">
								<strong>No trades for that</strong>
							</p>
						) : (
							trades.map((trade) => (
								<TradeBox key={trade.id} onItem={setPicked} trade={trade} />
							))
						)}
					</div>
				) : (
					<ul className="pt-op__list pt-rows pt-scroll">
						{TRADES.slice(0, 3).map((trade) => (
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
				)}

				<PriceCheck item={picked} />
			</section>
		</div>
	);
}
