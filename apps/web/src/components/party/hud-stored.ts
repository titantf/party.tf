// The layout this browser keeps between visits, and layout files: both are
// the layout as JSON with its schemaVersion, checked with the engine's own
// schema on the way in. An older or broken layout is dropped, never patched.

import { type HudLayout, hudLayoutSchema } from "@party.tf/hud";

import { readStored, writeStored } from "./stored";

const KEY = "party.hud.layout";

/** The first problem the schema found, with where it is. */
export function issueText(
	issues: readonly { message: string; path: readonly PropertyKey[] }[]
): string {
	const [issue] = issues;
	const where = issue?.path.map(String).join(".") ?? "";
	return `This layout cannot be used: ${where ? `${where} ` : ""}${issue?.message ?? "not valid"}`;
}

/** A layout read from text, or why it cannot be used. */
export function readLayout(
	text: string
): { layout: HudLayout; ok: true } | { error: string; ok: false } {
	let json: unknown;
	try {
		json = JSON.parse(text);
	} catch {
		return { error: "This file is not a HUD layout", ok: false };
	}
	const result = hudLayoutSchema.safeParse(json);
	if (!result.success) {
		return { error: issueText(result.error.issues), ok: false };
	}
	return { layout: result.data, ok: true };
}

/** The kept layout, if there is one this version can read. */
export function loadKeptLayout(): HudLayout | undefined {
	const text = readStored(KEY);
	if (text === null) {
		return;
	}
	const read = readLayout(text);
	if (read.ok) {
		return read.layout;
	}
	removeKept();
}

function removeKept(): void {
	try {
		window.localStorage.removeItem(KEY);
	} catch {
		// Storage is off: there is nothing kept to drop.
	}
}

export function keepLayout(layout: HudLayout): void {
	writeStored(KEY, JSON.stringify(layout));
}

const NOT_FILE = /[^a-z0-9]+/gi;

/** The layout as a file to save. */
export function layoutFile(layout: HudLayout): { blob: Blob; name: string } {
	const slug = layout.name.replace(NOT_FILE, "-").toLowerCase() || "hud";
	return {
		blob: new Blob([JSON.stringify(layout, null, "\t")], {
			type: "application/json",
		}),
		name: `${slug}.party-hud.json`,
	};
}
