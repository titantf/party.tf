// One trade, laid out the way TF2 Outpost did it: who and when on a bar,
// then a row of what they have, a row of what they want, and their notes.

import type { Trade } from "./example-data";
import { Glyph, type Item, ItemTile, Who } from "./parts";

function Side({
	items,
	name,
	onItem,
	or,
}: {
	items: readonly Item[];
	name: string;
	onItem: (item: Item) => void;
	/** What else they take, in words: "any craft hat". */
	or?: string;
}) {
	return (
		<div className="pt-trade__side">
			<b>{name}</b>
			<div className="pt-trade__items">
				{items.map((item) => (
					<ItemTile item={item} key={item.icon} onPick={onItem} size={64} />
				))}
				{or ? <span className="pt-trade__or">{or}</span> : null}
			</div>
		</div>
	);
}

export function TradeBox({
	onItem,
	trade,
}: {
	/** Opens an item in the price check. */
	onItem: (item: Item) => void;
	trade: Trade;
}) {
	return (
		<article className="pt-trade">
			<header>
				<Who name={trade.by} />
				<span
					className={trade.rep > 0 ? "pt-trade__rep" : "is-new pt-trade__rep"}
				>
					{trade.rep > 0 ? `+${trade.rep}` : "New"}
				</span>
				<small>
					{trade.bumped} · #{trade.id.slice(2)}
				</small>
				<button className="pt-btn pt-btn--row pt-btn--sm" type="button">
					<Glyph name="bookmark" />
					Watch
				</button>
				<button className="pt-btn pt-btn--sm pt-btn--tool" type="button">
					Send offer
				</button>
			</header>
			<Side items={trade.has} name="Has" onItem={onItem} />
			<Side
				items={trade.wants}
				name="Wants"
				onItem={onItem}
				or={trade.wantsText}
			/>
			<p>{trade.notes}</p>
		</article>
	);
}
