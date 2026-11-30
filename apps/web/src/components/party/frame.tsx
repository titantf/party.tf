// The frame every screen sits in: bar, scene, tabs, wire, page and footer.
// In Next this is the root layout's body; the tool comes from the route.

import type { ReactNode } from "react";

import { Flag, SteamGlyph } from "./parts";
import { Room } from "./room";
import { SceneHome } from "./scene-home";
import { TOOLS, type ToolId, toolById } from "./tools";
import { WIRE } from "./wire-data";

function Tabs({ tool }: { tool?: ToolId }) {
	return (
		<nav aria-label="Tools" className="pt-tabs">
			<a aria-current={tool ? undefined : "page"} href="/">
				Rec room
			</a>
			{TOOLS.map((entry) => (
				<a
					aria-current={entry.id === tool ? "page" : undefined}
					href={entry.href}
					key={entry.id}
				>
					<Flag team={entry.team} />
					{entry.name}
				</a>
			))}
		</nav>
	);
}

function Wire() {
	const items = (
		<ul>
			{WIRE.map((line) => (
				<li key={line.text}>
					<Flag team={toolById(line.tool).team} />
					{line.text}
				</li>
			))}
		</ul>
	);
	return (
		<div className="pt-wire">
			<b>Fresh</b>
			<div aria-hidden="true" className="pt-wire__track">
				{items}
				{items}
			</div>
		</div>
	);
}

export function Frame({
	children,
	tool,
}: {
	children: ReactNode;
	tool?: ToolId;
}) {
	const current = tool ? toolById(tool) : undefined;
	return (
		<div className="pt-app" data-tool={tool ?? "home"}>
			<header className="pt-mast">
				<a
					aria-label="party.tf, back to the rec room"
					className="pt-logo"
					href="/"
				>
					<span className="pt-logo__kicker">TF2 community tools</span>
					<span className="pt-logo__word">
						Party<b>.tf</b>
					</span>
				</a>
				<span className="pt-mast__note">Four tools, one room</span>
				<button
					aria-label="Sign in with Steam"
					className="pt-btn pt-btn--blu pt-btn--row pt-btn--sm pt-mast__signin"
					type="button"
				>
					<SteamGlyph />
					<span>Sign in with Steam</span>
				</button>
			</header>

			{current ? (
				<div className="pt-scene" data-tool={current.id}>
					<Room at={current.id} />
					<div className="pt-scene__title">
						<p>{current.kicker}</p>
						<h1>{current.name}</h1>
					</div>
					<Tabs tool={tool} />
				</div>
			) : (
				<SceneHome>
					<Tabs />
				</SceneHome>
			)}
			<div className="pt-scene-bar" />
			<Wire />

			<main className="pt-page" key={tool ?? "home"}>
				{children}
			</main>

			<footer className="pt-foot">
				<p>
					party.tf is a fan project and is not affiliated with Valve
					Corporation. Team Fortress, the Team Fortress logo and all related art
					are trademarks of Valve Corporation. Nothing here is sold for real
					money.
				</p>
				<nav aria-label="Footer">
					<a href="/">Rec room</a>
					<a href="https://renown.tf">renown.tf</a>
				</nav>
			</footer>
		</div>
	);
}
