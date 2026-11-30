// The rec room: one painting that every screen shares. Home shows the whole
// room. Each tool shows the same room moved to its own station, with that
// station in the lamplight and the rest in shade. The barn door on the right
// is where the screen title sits. The painting and the light are in frame.css.

import type { CSSProperties } from "react";

import { type ToolId, toolById } from "./tools";

export function Room({ at }: { at?: ToolId }) {
	return (
		<div
			aria-hidden="true"
			className="pt-room"
			data-at={at ?? "home"}
			style={at ? ({ "--pt-at": toolById(at).at } as CSSProperties) : undefined}
		/>
	);
}
