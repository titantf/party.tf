"use client";

// The lobby: your merc standing in the rec room, what it is wearing, the
// mode you picked, and one button to start it. Left and right change the mode, Enter starts it.
// The room behind (the frame's) turns to the mode's station as you pick.

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { classTitle } from "./classes";
import { mercSpec } from "./loadout-kit";
import { type LoadoutLink, recallLoadout, writeLoadout } from "./loadout-link";
import { LobbyFeed } from "./lobby-feed";
import { LobbyLocker } from "./lobby-locker";
import { useMenu } from "./menu";
import { MercBooth } from "./merc-booth";
import { ModeSelect } from "./mode-select";
import { StationArt } from "./room";
import { type ToolId, toolById } from "./tools";
import { useCatalog } from "./use-catalog";

const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);

/** A mode's address. The merc's own loadout goes along to the two modes
 * that dress or film it. */
function startHref(mode: ToolId, merc: LoadoutLink | null): Route {
	const { href } = toolById(mode);
	const carries = mode === "loadouts" || mode === "sfm";
	return merc && carries ? (`${href}?${writeLoadout(merc)}` as Route) : href;
}

export function LobbyView() {
	const { mode, pick, step } = useMenu();
	const router = useRouter();
	const [picking, setPicking] = useState(false);
	// The merc this browser last dressed at the lockers, if any.
	const [merc, setMerc] = useState<LoadoutLink | null>(null);

	useEffect(() => {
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

	const card = useRef<HTMLButtonElement>(null);

	/** Shuts mode select and hands the focus back to the card that opened it. */
	function shut() {
		setPicking(false);
		card.current?.focus();
	}

	// The lobby's keys, while mode select is shut and nobody is typing. Enter
	// starts the mode only from the room itself: on a link or a button it
	// stays that link's or button's own.
	useEffect(() => {
		if (picking) {
			return;
		}
		function onKey(event: KeyboardEvent) {
			const target = event.target as HTMLElement | null;
			if (target && TYPING.has(target.tagName)) {
				return;
			}
			if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
				step(event.key === "ArrowLeft" ? -1 : 1);
			} else if (event.key === "Enter" && target === document.body) {
				router.push(href);
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [href, picking, router, step]);

	return (
		<div className="pt-lobby" data-tool={mode}>
			<div className="pt-lobby__merc">
				<MercBooth
					label={`Your ${classTitle(cls)}`}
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
					ref={card}
					type="button"
				>
					<StationArt tool={mode} />
					<span>
						<b>{tool.name}</b>
					</span>
					<i className="pt-tag pt-tag--tool">Change</i>
				</button>
				<Link className="pt-btn pt-btn--tool pt-btn--xl" href={href}>
					{tool.go}
				</Link>
			</div>

			<LobbyLocker
				catalog={catalog.catalog}
				cls={cls}
				href={startHref("loadouts", merc)}
				kit={merc?.kit ?? null}
				name={merc?.name ?? ""}
			/>

			<p className="pt-lobby__legal">
				A fan project, not affiliated with Valve. Nothing here is sold.
			</p>

			{picking ? (
				<ModeSelect
					mode={mode}
					onClose={shut}
					onPick={(next) => {
						pick(next);
						shut();
					}}
				/>
			) : null}
		</div>
	);
}
