// One trade, laid out the way TF2 Outpost did it: who and when on a bar,
// what they have on the left, an arrow, what they want on the right, and
// their notes under it. It reads left to right, as a trade does.

import type { Trade } from "./example-data";
import { Glyph, type Item, ItemTile, Pick, Who } from "./parts";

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
	bookmarked,
	onBookmark,
	onItem,
	trade,
}: {
	bookmarked: boolean;
	onBookmark: () => void;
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
				<span className="pt-trade__do">
					<Pick
						className="pt-btn pt-btn--row pt-btn--sm"
						on={bookmarked}
						onClick={onBookmark}
					>
						<Glyph name="bookmark" />
						Bookmark
					</Pick>
					<button className="pt-btn pt-btn--sm pt-btn--tool" type="button">
						Send offer
					</button>
				</span>
			</header>
			<div className="pt-trade__swap">
				<Side items={trade.has} name="Has" onItem={onItem} />
				<span aria-hidden="true" className="pt-trade__arrow">
					<Glyph name="arrow" />
				</span>
				<Side
					items={trade.wants}
					name="Wants"
					onItem={onItem}
					or={trade.wantsText}
				/>
			</div>
			<p>{trade.notes}</p>
		</article>
	);
}
