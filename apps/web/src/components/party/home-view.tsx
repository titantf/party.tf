// Home, under the room: the four stations in words, what just came in, and
// how to start.

import { LOOKS } from "@party.tf/stage";

import { CLIPS, HUDS, LOADOUTS, TRADES } from "./example-data";
import { ItemTile, Rule, SteamGlyph } from "./parts";
import { TOOLS, type ToolId } from "./tools";

const FACTS: Readonly<Record<ToolId, readonly string[]>> = {
	hud: [
		"Every screen, every element",
		"Your own font",
		"Exports a ready folder",
	],
	loadouts: [
		"All nine classes",
		"Studio lighting presets",
		"Save, share and borrow",
	],
	sfm: [
		"Built-in poses and taunts",
		"Looks that work first time",
		"Posters and short clips",
	],
	trading: [
		"Has and wants, side by side",
		"Offers go through Steam",
		"Items only, never cash",
	],
};

export function HomeView() {
	return (
		<>
			<section className="pt-home-lede">
				<div>
					<p className="pt-eyebrow">Welcome to the rec room</p>
					<h2>Everything a merc does between rounds, under one roof.</h2>
				</div>
				<p className="pt-lede">
					Dress up, shoot a scene, draw your own HUD and swap hats. One sign-in,
					one look, and whatever you make in one corner works in the others.
				</p>
			</section>

			<section aria-label="The four tools" className="pt-stations">
				{TOOLS.map((tool) => (
					<article
						className="pt-paper pt-station"
						data-tool={tool.id}
						key={tool.id}
					>
						<div className="pt-station__tab">{tool.kicker}</div>
						<h3>{tool.name}</h3>
						<p>{tool.blurb}</p>
						<ul>
							{FACTS[tool.id].map((fact) => (
								<li key={fact}>{fact}</li>
							))}
						</ul>
						<a className="pt-btn pt-btn--tool" href={tool.href}>
							{tool.go}
						</a>
					</article>
				))}
			</section>

			<section>
				<Rule note="Example data">Just in</Rule>
				<div className="pt-justin">
					<ul className="pt-rows" data-tool="loadouts">
						{LOADOUTS.slice(0, 3).map((loadout) => (
							<li key={loadout.name}>
								<a className="pt-row" href="/loadouts">
									<ItemTile item={loadout.hat} />
									<span className="pt-row__name">
										{loadout.name}
										<small>
											{loadout.classId} by {loadout.by}
										</small>
									</span>
									<span className="pt-row__value">
										{loadout.saves}
										<small>saves</small>
									</span>
								</a>
							</li>
						))}
					</ul>
					<ul className="pt-rows" data-tool="trading">
						{TRADES.slice(0, 3).map((trade) => (
							<li key={trade.id}>
								<a className="pt-row" href="/trading">
									<ItemTile item={trade.has[0]} />
									<span className="pt-row__name">
										{trade.has[0].name}
										<small>
											for {trade.wants[0].name}, by {trade.by}
										</small>
									</span>
									<span className="pt-row__value">
										<small>{trade.bumped}</small>
									</span>
								</a>
							</li>
						))}
					</ul>
					<ul className="pt-rows">
						{HUDS.slice(0, 2).map((hud) => (
							<li key={hud.name}>
								<a className="pt-row" href="/hud">
									<span className="pt-row__name">
										{hud.name}
										<small>
											HUD by {hud.by}, {hud.ratios}
										</small>
									</span>
									<span className="pt-row__value">
										<small>{hud.tags}</small>
									</span>
								</a>
							</li>
						))}
						<li>
							<a className="pt-row" href="/sfm">
								<span className="pt-row__name">
									{CLIPS[0].title}
									<small>
										Clip by {CLIPS[0].by}, {LOOKS[CLIPS[0].look].name} look
									</small>
								</span>
								<span className="pt-row__value">
									<small>5 s loop</small>
								</span>
							</a>
						</li>
					</ul>
				</div>
			</section>

			<section className="pt-panel pt-steps">
				<div>
					<b>1</b>
					<span>Sign in with Steam. There is nothing to install.</span>
				</div>
				<div>
					<b>2</b>
					<span>
						Pick a station and make something. It saves to your account.
					</span>
				</div>
				<div>
					<b>3</b>
					<span>
						Share the link. Anyone can open it, save it and build on it.
					</span>
				</div>
				<button className="pt-btn pt-btn--blu pt-btn--row" type="button">
					<SteamGlyph />
					Sign in with Steam
				</button>
			</section>
		</>
	);
}
