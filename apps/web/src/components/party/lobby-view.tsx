"use client";

// The lobby: your merc standing in the rec room, the mode you picked, and
// one button to start it. Left and right change the mode, Enter starts it.
// The room turns to the mode's station as you pick.

import { useEffect, useMemo, useState } from "react";

import { CLASSES } from "./example-data";
import { mercSpec } from "./loadout-kit";
import { type LoadoutLink, recallLoadout, writeLoadout } from "./loadout-link";
import { LobbyFeed } from "./lobby-feed";
import { MercBooth } from "./merc-booth";
import { ModeSelect } from "./mode-select";
import { Room, StationArt } from "./room";
import { isToolId, TOOLS, type ToolId, toolById } from "./tools";
import { useCatalog } from "./use-catalog";

/** Where this browser keeps the mode it last picked. */
const LAST_MODE = "party.tf:mode";
const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/** A mode's address. The merc's own loadout goes along to the two modes
 * that dress or film it. */
function startHref(mode: ToolId, merc: LoadoutLink | null): string {
	const { href } = toolById(mode);
	const carries = mode === "loadouts" || mode === "sfm";
	return merc && carries ? `${href}?${writeLoadout(merc)}` : href;
}

export function LobbyView() {
	const [mode, setMode] = useState<ToolId>("loadouts");
	const [picking, setPicking] = useState(false);
	// The merc this browser last dressed at the lockers, if any.
	const [merc, setMerc] = useState<LoadoutLink | null>(null);

	useEffect(() => {
		const last = window.localStorage.getItem(LAST_MODE) ?? "";
		if (isToolId(last)) {
			setMode(last);
		}
		setMerc(recallLoadout());
	}, []);

	const cls = merc?.cls ?? "soldier";
	const catalog = useCatalog(cls);
	const spec = useMemo(
		() =>
			mercSpec(
				catalog.catalog,
				cls,
				merc?.kit ?? null,
				merc?.held ?? "primary",
				merc?.effect ?? ""
			),
		[catalog.catalog, cls, merc]
	);
	const tool = toolById(mode);
	const href = startHref(mode, merc);

	function pick(next: ToolId) {
		setMode(next);
		window.localStorage.setItem(LAST_MODE, next);
	}

	// The lobby's keys, while the mode select is shut and nobody is typing.
	useEffect(() => {
		if (picking) {
			return;
		}
		function onKey(event: KeyboardEvent) {
			const target = event.target as HTMLElement | null;
			if (target && TYPING.has(target.tagName)) {
				return;
			}
			const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
			if (step) {
				const now = TOOLS.findIndex((entry) => entry.id === mode);
				const next = TOOLS[(now + step + TOOLS.length) % TOOLS.length];
				setMode(next.id);
				window.localStorage.setItem(LAST_MODE, next.id);
			} else if (event.key === "Enter" && target?.tagName !== "BUTTON") {
				window.location.assign(href);
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [href, mode, picking]);

	return (
		<div className="pt-lobby" data-tool={mode}>
			<Room at={mode} />
			<div className="pt-lobby__merc">
				<MercBooth
					label={`Your ${CLASSES.find((entry) => entry.id === cls)?.name ?? "merc"}`}
					light={merc?.light ?? "studio"}
					spec={spec}
				/>
			</div>

			<LobbyFeed />

			<div className="pt-lobby__start">
				<button
					aria-haspopup="dialog"
					className="pt-mode"
					onClick={() => setPicking(true)}
					type="button"
				>
					<StationArt tool={mode} />
					<span>
						<small>Mode</small>
						<b>{tool.name}</b>
						<em>{tool.kicker}</em>
					</span>
					<i>Change</i>
				</button>
				<a className="pt-btn pt-btn--tool pt-btn--xl" href={href}>
					{tool.go}
				</a>
			</div>

			<p className="pt-lobby__legal">
				A fan project, not affiliated with Valve. Nothing here is sold.
			</p>

			{picking ? (
				<ModeSelect
					mode={mode}
					onClose={() => setPicking(false)}
					onPick={(next) => {
						pick(next);
						setPicking(false);
					}}
				/>
			) : null}
		</div>
	);
}
