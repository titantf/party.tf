// The HUD builder's two calls to the server: the catalogue (every screen,
// element and TF2's default placement of each) and the compiler, which turns
// a layout and its uploaded fonts into a zip for tf/custom.

import {
	HUD_LAYOUT_VERSION,
	type HudLayout,
	type ScreenDef,
} from "@party.tf/hud";
import type { HudDefaults } from "@party.tf/hud/server";

import { ENV } from "@/env";

export interface HudCatalogue {
	defaults: HudDefaults;
	schemaVersion: number;
	screens: readonly ScreenDef[];
}

/** An uploaded font file, sent as "font:<id>" next to the layout. */
export interface FontUpload {
	file: Blob;
	id: string;
	name: string;
}

/** A failed call: "offline" when the server could not be reached at all. */
export class HudApiError extends Error {
	readonly offline: boolean;

	constructor(message: string, options: ErrorOptions & { offline: boolean }) {
		super(message, { cause: options.cause });
		this.name = "HudApiError";
		this.offline = options.offline;
	}
}

const API = "/api/hud";
const ZIP_NAME = /filename="([^"]+)"/;

function url(path: string): string {
	return `${ENV.NEXT_PUBLIC_SERVER_URL}${API}${path}`;
}

async function send(path: string, init?: RequestInit): Promise<Response> {
	let response: Response;
	try {
		response = await fetch(url(path), init);
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError") {
			throw error;
		}
		throw new HudApiError("The HUD server cannot be reached", {
			cause: error,
			offline: true,
		});
	}
	if (!response.ok) {
		throw new HudApiError(await problem(response), { offline: false });
	}
	return response;
}

/** The message a failed response carries, or its status. */
async function problem(response: Response): Promise<string> {
	try {
		const body = (await response.json()) as {
			error?: string;
			issues?: { message: string; path: string }[];
		};
		const first = body.issues?.[0];
		if (first) {
			return `${body.error ?? "Not valid"}: ${first.path} ${first.message}`;
		}
		if (body.error) {
			return body.error;
		}
	} catch {
		// Not JSON: the status says enough.
	}
	return `The HUD server answered ${response.status}`;
}

export async function fetchCatalogue(
	signal: AbortSignal
): Promise<HudCatalogue> {
	const response = await send("/catalogue", { signal });
	const catalogue = (await response.json()) as HudCatalogue;
	if (catalogue.schemaVersion !== HUD_LAYOUT_VERSION) {
		throw new HudApiError(
			`The HUD server speaks layout version ${catalogue.schemaVersion}, this page ${HUD_LAYOUT_VERSION}; reload the page`,
			{ offline: false }
		);
	}
	return catalogue;
}

export interface CompiledZip {
	blob: Blob;
	name: string;
}

/** Posts the layout, as JSON alone or with its fonts as multipart. */
export async function compileLayout(
	layout: HudLayout,
	uploads: readonly FontUpload[]
): Promise<CompiledZip> {
	const json = JSON.stringify(layout);
	let init: RequestInit;
	if (uploads.length === 0) {
		init = {
			body: json,
			headers: { "Content-Type": "application/json" },
			method: "POST",
		};
	} else {
		const form = new FormData();
		form.set("layout", json);
		for (const upload of uploads) {
			form.set(`font:${upload.id}`, upload.file, upload.name);
		}
		init = { body: form, method: "POST" };
	}
	const response = await send("/compile", init);
	const disposition = response.headers.get("Content-Disposition") ?? "";
	const name = ZIP_NAME.exec(disposition)?.[1] ?? "party-hud.zip";
	return { blob: await response.blob(), name };
}

/** Hands a file to the browser's downloads. */
export function saveFile(blob: Blob, name: string): void {
	const href = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = href;
	link.download = name;
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(href);
}
