// What the board says while the catalogue loads, or when the HUD server
// cannot be reached, in the game's own words, with a retry. The builder
// never draws elements of its own instead.

import type { CatalogueState } from "./hud-catalogue";

function Message({
	onRetry,
	state,
}: {
	onRetry: () => void;
	state: Exclude<CatalogueState, { status: "ready" }>;
}) {
	if (state.status === "loading") {
		return (
			<div aria-live="polite" className="pt-hb-status" role="status">
				<strong>Connecting...</strong>
				<span>Retrieving the HUD files</span>
			</div>
		);
	}
	return (
		<div className="is-failed pt-hb-status" role="alert">
			<strong>{state.offline ? "Connection lost" : "Server error"}</strong>
			<span>{state.message}</span>
			<button className="pt-btn pt-btn--tool" onClick={onRetry} type="button">
				Retry
			</button>
		</div>
	);
}

/** The board's frame with the message where the board goes. */
export function CatalogueStatus(props: {
	onRetry: () => void;
	state: Exclude<CatalogueState, { status: "ready" }>;
}) {
	return (
		<section className="pt-hud pt-hud--waiting">
			<div className="pt-fit">
				<div className="pt-hud__frame">
					<div className="pt-hud-board pt-hud-board--waiting">
						<Message {...props} />
					</div>
				</div>
			</div>
		</section>
	);
}
