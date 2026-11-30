// The frame every screen sits in, built like a game's menu: one bar on top,
// and one screen under it that is exactly as tall as the window. The page
// itself never scrolls; a panel that holds more than fits scrolls inside.
// Behind a tool stands the rec room, turned to that tool's station.

import type { ReactNode } from "react";

import { Flag, SteamGlyph } from "./parts";
import { Room } from "./room";
import { TOOLS, type ToolId } from "./tools";

export function Frame({
	children,
	tool,
}: {
	children: ReactNode;
	/** The tool on screen. The lobby has none and brings its own room. */
	tool?: ToolId;
}) {
	return (
		<div className="pt-app" data-tool={tool ?? "lobby"}>
			{tool ? <Room at={tool} /> : null}
			<header className="pt-top">
				<a
					aria-label="party.tf, back to the lobby"
					className="pt-logo"
					href="/"
				>
					Party<b>.tf</b>
				</a>
				<nav aria-label="Modes" className="pt-tabs">
					<a aria-current={tool ? undefined : "page"} href="/">
						Lobby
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
				<button
					aria-label="Sign in with Steam"
					className="pt-btn pt-btn--blu pt-btn--row pt-btn--sm pt-top__signin"
					type="button"
				>
					<SteamGlyph />
					<span>Sign in</span>
				</button>
			</header>
			<main className="pt-main">{children}</main>
		</div>
	);
}
