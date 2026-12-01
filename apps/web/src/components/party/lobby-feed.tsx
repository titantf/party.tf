// The lobby's feed: what just came in from the four modes, a row each.

import { LOOKS } from "@party.tf/stage";
import type { Route } from "next";
import Link from "next/link";

import { CLIPS, HUDS, LOADOUTS, TRADES } from "./example-data";
import { type Item, ItemTile } from "./parts";
import type { ToolId } from "./tools";

interface FeedRow {
	href: Route;
	item?: Item;
	name: string;
	note: string;
	tool: ToolId;
	value: string;
}

const ROWS: readonly FeedRow[] = [
	...LOADOUTS.slice(0, 2).map(
		(loadout): FeedRow => ({
			href: "/loadouts",
			item: loadout.hat,
			name: loadout.name,
			note: `${loadout.classId} by ${loadout.by}`,
			tool: "loadouts",
			value: `${loadout.saves} saves`,
		})
	),
	...TRADES.slice(0, 2).map(
		(trade): FeedRow => ({
			href: "/outpost",
			item: trade.has[0],
			name: trade.has[0].name,
			note: `for ${trade.wants[0].name}, by ${trade.by}`,
			tool: "outpost",
			value: trade.bumped,
		})
	),
	...HUDS.slice(0, 1).map(
		(hud): FeedRow => ({
			href: "/hud",
			name: hud.name,
			note: `HUD by ${hud.by}`,
			tool: "hud",
			value: hud.tags,
		})
	),
	...CLIPS.slice(0, 1).map(
		(clip): FeedRow => ({
			href: "/sfm",
			name: clip.title,
			note: `${LOOKS[clip.look].name}, by ${clip.by}`,
			tool: "sfm",
			value: clip.length,
		})
	),
];

export function LobbyFeed() {
	return (
		<aside className="pt-lobby__feed">
			<h2 className="pt-panel__head">
				Just in
				<small>Example data</small>
			</h2>
			<ul className="pt-rows pt-scroll">
				{ROWS.map((row) => (
					<li data-tool={row.tool} key={row.name}>
						<Link className="pt-row" href={row.href}>
							{row.item ? (
								<ItemTile item={row.item} size={44} />
							) : (
								<span className="pt-lobby__dot" />
							)}
							<span className="pt-row__name">
								{row.name}
								<small>{row.note}</small>
							</span>
							<span className="pt-row__value">
								<small>{row.value}</small>
							</span>
						</Link>
					</li>
				))}
			</ul>
		</aside>
	);
}
