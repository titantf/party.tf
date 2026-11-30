"use client";

// Trading: the board of open trades, and a price check that lists standing
// buy and sell orders for one item. Items for items, never cash.

import { type ChangeEvent, useState } from "react";

import { TRADES, type Trade } from "./example-data";
import { Brief, type Item, ItemTile, itemTitle, Rule, Who } from "./parts";
import { CLASSIFIEDS, type Order, QUALITY_FILTERS } from "./trade-data";
import { TradeNote } from "./trade-note";

type Filter = (typeof QUALITY_FILTERS)[number];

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

export function TradingView() {
	const [filter, setFilter] = useState<Filter>("All");
	const [query, setQuery] = useState("");
	const [picked, setPicked] = useState<Item>(CLASSIFIEDS[0].item);

	const search = (event: ChangeEvent<HTMLInputElement>) =>
		setQuery(event.target.value);

	const trades = TRADES.filter((trade) => matches(trade, filter, query));
	const classified = CLASSIFIEDS.find(
		(entry) => entry.item.icon === picked.icon
	);

	return (
		<>
			<Brief label="Open trades" value="3,118">
				Post what you have and what you want, and people send offers. Click any
				item to see who is buying and selling it right now. Items for items
				only: keys and metal are fine, cash never is.
			</Brief>

			<div className="pt-tr-bar">
				<label className="pt-tr-bar__search">
					<span className="pt-sr">Search the board</span>
					<input
						className="pt-input"
						onChange={search}
						placeholder="Search an item, like Team Captain"
						type="search"
						value={query}
					/>
				</label>
				<fieldset aria-label="Quality" className="pt-picks">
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
				</fieldset>
				<button className="pt-btn pt-btn--tool pt-tr-bar__post" type="button">
					Post a trade
				</button>
			</div>

			<section className="pt-tr">
				<div className="pt-board">
					{trades.length === 0 ? (
						<div className="pt-empty">
							<strong>Nothing pinned up for that</strong>
							<small>
								Try another item name, or post the trade you are after.
							</small>
						</div>
					) : (
						trades.map((trade) => (
							<TradeNote key={trade.id} onItem={setPicked} trade={trade} />
						))
					)}
				</div>

				<aside className="pt-panel pt-price">
					<h2 className="pt-panel__head">
						Price check
						<small>Example data</small>
					</h2>
					<div className="pt-price__item">
						<ItemTile item={picked} size={92} />
						<div>
							<b className={`pt-q-${picked.quality}`}>{itemTitle(picked)}</b>
							<span>
								{classified
									? `Usually ${classified.usual}`
									: "No recent trades"}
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
					<p className="pt-price__rule">
						Keys and refined metal are TF2 items. Nobody on party.tf pays or
						gets paid in cash.
					</p>
				</aside>
			</section>

			<section>
				<Rule note="Example data">Recently done</Rule>
				<ul className="pt-rows pt-tr-done">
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
			</section>
		</>
	);
}
