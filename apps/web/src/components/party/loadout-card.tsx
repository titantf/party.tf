// A saved loadout as a snapshot pinned up by its owner: the class, what it
// wears, who made it, and how many people kept a copy.

import type { SavedLoadout } from "./example-data";
import { Glyph, ItemTile, Who } from "./parts";
import { Pic } from "./pic";

export function LoadoutCard({ loadout }: { loadout: SavedLoadout }) {
	return (
		<article className="pt-card pt-paper">
			<div className="pt-card__photo">
				<Pic
					alt=""
					kind="class"
					src={`/assets/tf2/class-${loadout.classId}.png`}
				/>
				<div className="pt-card__items">
					{loadout.items.map((item) => (
						<ItemTile item={item} key={item.icon} size={52} />
					))}
				</div>
			</div>
			<h3>{loadout.name}</h3>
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
