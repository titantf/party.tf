"use client";

// The frame every screen sits in, built like a game's menu: one bar on top,
// and one screen under it that is exactly as tall as the window. The page
// itself never scrolls; a panel that holds more than fits scrolls inside.
//
// The frame stays up while the screen under it changes, so nothing reloads:
// the rec room behind pans to the station of the tool you open, and Escape
// brings you back to the lobby, as in a game.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";

import { useMenu } from "./menu";
import { Flag, SteamGlyph } from "./parts";
import { Room } from "./room";
import { TOOLS, type ToolId } from "./tools";

const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/** The tool an address shows, or none for the lobby. */
function toolAt(pathname: string): ToolId | undefined {
	return TOOLS.find((tool) => pathname.startsWith(tool.href))?.id;
}

export function Frame({ children }: { children: ReactNode }) {
	const tool = toolAt(usePathname());
	const { mode } = useMenu();
	const router = useRouter();

	// Escape leaves a tool for the lobby, unless something else wants the key:
	// a field being typed in, or a dialog that is open.
	useEffect(() => {
		if (!tool) {
			return;
		}
		function onKey(event: KeyboardEvent) {
			const target = event.target as HTMLElement | null;
			const busy =
				(target && TYPING.has(target.tagName)) ||
				document.querySelector('[role="dialog"]');
			if (event.key === "Escape" && !busy) {
				router.push("/");
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [router, tool]);

	return (
		<div className="pt-app" data-tool={tool ?? "lobby"}>
			{/* In the lobby the room looks at the mode you have picked. */}
			<Room at={tool ?? mode} />
			<header className="pt-top">
				<Link
					aria-label="party.tf, back to the lobby"
					className="pt-logo"
					href="/"
				>
					Party<b>.tf</b>
				</Link>
				<nav aria-label="Modes" className="pt-tabs">
					<Link aria-current={tool ? undefined : "page"} href="/">
						Lobby
					</Link>
					{TOOLS.map((entry) => (
						<Link
							aria-current={entry.id === tool ? "page" : undefined}
							href={entry.href}
							key={entry.id}
						>
							<Flag team={entry.team} />
							{entry.name}
						</Link>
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
