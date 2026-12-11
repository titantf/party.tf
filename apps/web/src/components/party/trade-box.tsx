"use client";

// One trade, laid out the way TF2 Outpost did it: who and when on a bar,
// then one row that reads left to right: the items they have, the arrow,
// the items they want. Their notes sit under it, and under the notes the
// comments, closed until the count is pressed. When the row is too long,
// the arrow and the wanted items move to the next line together.

import { useState } from "react";

import type { Trade } from "./example-data";
import { Glyph, type Item, ItemTile, Pick, Who } from "./parts";
import { commentCount, TradeThread } from "./trade-thread";

/** One side of the trade: its items in a row, named for screen readers. */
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
		// biome-ignore lint/a11y/useSemanticElements: a fieldset is for form fields
		<div aria-label={name} className="pt-trade__items" role="group">
			{items.map((item) => (
				<ItemTile item={item} key={item.icon} onPick={onItem} size={64} />
			))}
			{or ? <span className="pt-trade__or">{or}</span> : null}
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
	const [talking, setTalking] = useState(false);
	const comments = trade.comments ?? [];
	const threadId = `thread-${trade.id}`;
	return (
		<article className="pt-trade">
			<header>
				<Who name={trade.by} />
				<span
					className={trade.rep > 0 ? "pt-trade__rep" : "is-new pt-trade__rep"}
				>
					{trade.rep > 0 ? `+${trade.rep}` : "New"}
				</span>
				<small>{trade.bumped}</small>
				<span className="pt-trade__do">
					<Pick
						aria-label="Bookmark"
						className="pt-btn pt-btn--row pt-btn--sm"
						on={bookmarked}
						onClick={onBookmark}
						title="Bookmark"
					>
						<Glyph name="bookmark" />
					</Pick>
					<button className="pt-btn pt-btn--sm pt-btn--tool" type="button">
						Send offer
					</button>
				</span>
			</header>
			<div className="pt-trade__swap">
				<Side items={trade.has} name="Has" onItem={onItem} />
				<div className="pt-trade__for">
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
			</div>
			<p>{trade.notes}</p>
			<footer className="pt-trade__talk">
				<button
					aria-controls={talking ? threadId : undefined}
					aria-expanded={talking}
					className="pt-trade__count"
					onClick={() => setTalking(!talking)}
					type="button"
				>
					<Glyph name="comment" />
					{commentCount(comments.length)}
				</button>
			</footer>
			{talking ? <TradeThread comments={comments} id={threadId} /> : null}
		</article>
	);
}
