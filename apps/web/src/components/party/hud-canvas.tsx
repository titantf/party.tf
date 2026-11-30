"use client";

// The drafting table: a game frame with the HUD on top. Drag any element to
// move it; it snaps to a half percent grid, the way HUD authors nudge .res
// values. Everything is drawn in the chosen font and colour.

import { type CSSProperties, type PointerEvent, useRef } from "react";

import { CLASSES } from "./example-data";
import type { ElementKind, HealthState, HudElement } from "./hud-data";
import { Pic } from "./pic";

export interface HudLook {
	font: string;
	health: HealthState;
	healthValue: number;
	ink: string;
	toggles: Readonly<Record<string, boolean>>;
}

function Cross() {
	return (
		<svg aria-hidden="true" viewBox="0 0 24 24">
			<path d="M8.5 2h7v6.5H22v7h-6.5V22h-7v-6.5H2v-7h6.5z" />
		</svg>
	);
}

function KillLine({ a, b, weapon }: { a: string; b: string; weapon: string }) {
	return (
		<span className="pt-hk__kill">
			<b className="is-red">{a}</b>
			<i>{weapon}</i>
			<b className="is-blu">{b}</b>
		</span>
	);
}

/** One element, drawn the way it shows in game. */
function Draw({ kind, look }: { kind: ElementKind; look: HudLook }) {
	switch (kind) {
		case "health":
			return (
				<span className={`pt-hk__health is-${look.health}`}>
					<Cross />
					<strong>{look.healthValue}</strong>
				</span>
			);
		case "ammo":
			return (
				<span className="pt-hk__ammo">
					<strong>4</strong>
					<small>20</small>
				</span>
			);
		case "timer":
			return <span className="pt-hk__timer">4:59</span>;
		case "killfeed":
			return (
				<span className="pt-hk__feed">
					<KillLine a="batters_up" b="le_sapeur" weapon="Scattergun" />
					<KillLine a="herr_doktor" b="tavish.d" weapon="Ubersaw" />
					<KillLine a="Dell_Conagher" b="you" weapon="Sentry" />
				</span>
			);
		case "crosshair":
			return (
				<span className="pt-hk__cross">
					<svg aria-hidden="true" viewBox="0 0 24 24">
						<circle cx="12" cy="12" fill="none" r="7" strokeWidth="2" />
						<circle cx="12" cy="12" r="1.6" />
					</svg>
				</span>
			);
		case "damage":
			return look.toggles.hitmarker ? (
				<span className="pt-hk__damage">-62</span>
			) : (
				<span />
			);
		case "uber":
			return (
				<span className="pt-hk__uber">
					<small>ÜberCharge</small>
					<i>
						<i style={{ width: "78%" }} />
					</i>
					<strong>78%</strong>
				</span>
			);
		case "chat":
			return (
				<span className="pt-hk__chat">
					<span>
						<b className="is-blu">pocket.medic</b> uber ready, push left
					</span>
					<span>
						<b className="is-red">batters_up</b> gg
					</span>
				</span>
			);
		case "scoreboard":
			return (
				<span className="pt-hk__board">
					{(["blu", "red"] as const).map((team) => (
						<span className={`is-${team}`} key={team}>
							<b>
								{team.toUpperCase()}
								<strong>{team === "blu" ? 2 : 1}</strong>
							</b>
							{CLASSES.slice(0, 6).map((entry, index) => (
								<span key={entry.id}>
									<Pic
										alt=""
										kind="class"
										src={`/assets/tf2/class-${entry.id}.png`}
									/>
									{entry.name} player
									<em>{40 - index * 6}</em>
								</span>
							))}
						</span>
					))}
				</span>
			);
		case "menu":
			return (
				<span className="pt-hk__menu">
					{["Find a game", "Training", "Items", "Settings", "Quit"].map(
						(label, index) => (
							<span className={index === 0 ? "is-first" : ""} key={label}>
								{label}
							</span>
						)
					)}
				</span>
			);
		case "logo":
			return (
				<span className="pt-hk__logo">
					Team
					<br />
					Fortress
				</span>
			);
		case "classes":
			return (
				<span className="pt-hk__classes">
					{CLASSES.map((entry) => (
						<Pic
							alt=""
							key={entry.id}
							kind="class"
							src={`/assets/tf2/class-${entry.id}.png`}
						/>
					))}
				</span>
			);
		case "loadout":
			return <span className="pt-hk__loadout">Edit loadout</span>;
		default:
			return null;
	}
}

const SNAP = 0.5;

export function HudCanvas({
	elements,
	grid,
	look,
	onMove,
	onSelect,
	ratio,
	selected,
	set,
}: {
	elements: readonly HudElement[];
	grid: boolean;
	look: HudLook;
	onMove: (id: string, x: number, y: number) => void;
	onSelect: (id: string) => void;
	ratio: number;
	selected: string;
	set: string;
}) {
	const boardRef = useRef<HTMLDivElement>(null);
	const drag = useRef<{ dx: number; dy: number; id: string } | null>(null);

	function point(event: PointerEvent): { x: number; y: number } {
		const box = boardRef.current?.getBoundingClientRect();
		if (!box) {
			return { x: 0, y: 0 };
		}
		return {
			x: ((event.clientX - box.left) / box.width) * 100,
			y: ((event.clientY - box.top) / box.height) * 100,
		};
	}

	function down(event: PointerEvent<HTMLButtonElement>, item: HudElement) {
		onSelect(item.id);
		const at = point(event);
		drag.current = { dx: at.x - item.x, dy: at.y - item.y, id: item.id };
		event.currentTarget.setPointerCapture(event.pointerId);
	}

	function move(event: PointerEvent<HTMLButtonElement>) {
		if (!drag.current) {
			return;
		}
		const at = point(event);
		const snap = (value: number) =>
			Math.min(98, Math.max(2, Math.round(value / SNAP) * SNAP));
		onMove(
			drag.current.id,
			snap(at.x - drag.current.dx),
			snap(at.y - drag.current.dy)
		);
	}

	function up() {
		drag.current = null;
	}

	const style = {
		"--hud-font": look.font,
		"--hud-ink": look.ink,
		aspectRatio: String(ratio),
		// Never taller than most of the window, whatever the ratio.
		width: `min(100%, ${Math.round(72 * ratio)}vh)`,
	} as CSSProperties;

	return (
		<div
			className={grid ? "has-grid pt-hud-board" : "pt-hud-board"}
			ref={boardRef}
			style={style}
		>
			<Pic
				alt=""
				className="pt-hud-board__set"
				eager
				kind="map"
				src={`/assets/maps/${set}.webp`}
			/>
			{look.toggles.minmode ? null : (
				<span aria-hidden="true" className="pt-hud-board__guide" />
			)}
			{elements.map((item) => {
				if (
					look.toggles.minmode &&
					(item.kind === "chat" || item.kind === "uber")
				) {
					return null;
				}
				return (
					<button
						aria-label={`${item.name}, drag to move`}
						aria-pressed={item.id === selected}
						className={`pt-hk pt-hk--${item.kind}${item.id === selected ? "is-on" : ""}`}
						key={item.id}
						onPointerCancel={up}
						onPointerDown={(event) => down(event, item)}
						onPointerMove={move}
						onPointerUp={up}
						style={{ left: `${item.x}%`, top: `${item.y}%` }}
						type="button"
					>
						<Draw kind={item.kind} look={look} />
						{item.id === selected ? (
							<span className="pt-hk__tag">{item.name}</span>
						) : null}
					</button>
				);
			})}
		</div>
	);
}
