// The rec room: one painting behind every screen. A tool shows the room
// turned to its own station, with that station in the lamplight and the
// rest in shade. The painting and the light are in frame.css.

import type { CSSProperties } from "react";

import { type ToolId, toolById } from "./tools";

function at(tool: ToolId): CSSProperties {
	return { "--pt-at": toolById(tool).at } as CSSProperties;
}

export function Room({ at: tool }: { at: ToolId }) {
	return <div aria-hidden="true" className="pt-room" style={at(tool)} />;
}

/** A crop of the painting at one tool's station, for a mode's card. */
export function StationArt({ tool }: { tool: ToolId }) {
	return (
		<span aria-hidden="true" className="pt-art">
			<i style={at(tool)} />
		</span>
	);
}
