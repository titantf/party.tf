"use client";

// Mode select: the four tools as four tiles over the lobby. Click one, or
// move with the arrow keys and press Enter. Escape goes back.

import { useEffect, useRef } from "react";

import { Flag } from "./parts";
import { StationArt } from "./room";
import { TOOLS, type ToolId } from "./tools";

export function ModeSelect({
	mode,
	onClose,
	onPick,
}: {
	mode: ToolId;
	onClose: () => void;
	onPick: (mode: ToolId) => void;
}) {
	const tiles = useRef<(HTMLButtonElement | null)[]>([]);
	// The mode it opened on gets the focus; later moves are the player's.
	const first = useRef(mode);
	useEffect(() => {
		tiles.current[
			TOOLS.findIndex((tool) => tool.id === first.current)
		]?.focus();
	}, []);

	// Escape goes back; left and right move along the tiles.
	useEffect(() => {
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") {
				onClose();
				return;
			}
			const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
			if (!step) {
				return;
			}
			event.preventDefault();
			const now = tiles.current.indexOf(
				document.activeElement as HTMLButtonElement
			);
			const next = (Math.max(now, 0) + step + TOOLS.length) % TOOLS.length;
			tiles.current[next]?.focus();
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	return (
		<div
			aria-label="Select mode"
			aria-modal="true"
			className="pt-modes"
			role="dialog"
		>
			<button
				aria-label="Back to the lobby"
				className="pt-modes__veil"
				onClick={onClose}
				type="button"
			/>
			<div className="pt-modes__sheet">
				<h2>Select mode</h2>
				<div className="pt-modes__row">
					{TOOLS.map((tool, index) => (
						<button
							aria-pressed={tool.id === mode}
							className="pt-modes__tile"
							data-tool={tool.id}
							key={tool.id}
							onClick={() => onPick(tool.id)}
							ref={(node) => {
								tiles.current[index] = node;
							}}
							type="button"
						>
							<StationArt tool={tool.id} />
							<b>
								<Flag team={tool.team} />
								{tool.name}
							</b>
							<small>{tool.kicker}</small>
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
