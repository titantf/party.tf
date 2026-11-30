// One trade, the Outpost way: a note pinned to the board. What they have on
// the left, what they want on the right, a few lines, and an offer button.

import type { Trade } from "./example-data";
import { Glyph, type Item, ItemTile, Who } from "./parts";

export function TradeNote({
	onItem,
	trade,
}: {
	onItem: (item: Item) => void;
	trade: Trade;
}) {
	return (
		<article className="pt-note pt-paper">
			<header>
				<Who name={trade.by} />
				<span
					className={trade.rep > 0 ? "pt-note__rep" : "is-new pt-note__rep"}
				>
					{trade.rep > 0 ? `+${trade.rep}` : "New"}
				</span>
				<small>{trade.bumped}</small>
			</header>

			<div className="pt-note__swap">
				<div>
					<b>Has</b>
					<div className="pt-note__items">
						{trade.has.map((item) => (
							<ItemTile item={item} key={item.icon} onPick={onItem} size={58} />
						))}
					</div>
				</div>
				<span aria-hidden="true" className="pt-note__arrow">
					<Glyph name="swap" />
				</span>
				<div>
					<b>Wants</b>
					<div className="pt-note__items">
						{trade.wants.map((item) => (
							<ItemTile item={item} key={item.icon} onPick={onItem} size={58} />
						))}
						{trade.wantsText ? (
							<span className="pt-note__or">{trade.wantsText}</span>
						) : null}
					</div>
				</div>
			</div>

			<p>{trade.notes}</p>

			<footer>
				<button className="pt-btn pt-btn--sm pt-btn--tool" type="button">
					Send offer
				</button>
				<button className="pt-btn pt-btn--row pt-btn--sm" type="button">
					<Glyph name="bookmark" />
					Watch
				</button>
				<span>#{trade.id.slice(2)}</span>
			</footer>
		</article>
	);
}
