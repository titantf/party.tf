// HUD builder API. Public, no sign-in: anyone can build a HUD. Saving HUDs
// belongs to the loadouts API; this only describes the screens and compiles
// a posted layout into a zip for tf/custom.
//
// GET  /catalogue  screens, elements and TF2's default positions
// POST /compile    a layout as JSON, or multipart with "layout" (JSON) and
//                  one "font:<id>" file per uploaded font; returns the zip

import {
	HUD_LAYOUT_VERSION,
	HUD_SCREENS,
	type HudLayout,
	hudLayoutSchema,
} from "@party.tf/hud";
import {
	compileHud,
	describeDefaults,
	type HudBase,
	HudCompileError,
	type HudDefaults,
	hudBaseExists,
	openHudBaseDir,
	packHud,
} from "@party.tf/hud/server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

export const HUD_LIMITS = {
	/** Whole request: the layout plus every font file. */
	bodyBytes: 6 * 1024 * 1024,
	fontBytes: 2 * 1024 * 1024,
	fonts: 4,
	/** Validation issues sent back at most. */
	issues: 50,
	layoutBytes: 256 * 1024,
} as const;

const FONT_FIELD = "font:";

type Parsed =
	| { fonts: Map<string, Uint8Array>; layout: unknown; ok: true }
	| { error: string; ok: false; status: 400 | 413 | 415 };

function tooLarge(what: string, limit: number): Parsed {
	return {
		error: `${what} is over ${Math.round(limit / 1024)} KB`,
		ok: false,
		status: 413,
	};
}

function parseLayoutText(text: string): Parsed {
	if (text.length > HUD_LIMITS.layoutBytes) {
		return tooLarge("The layout", HUD_LIMITS.layoutBytes);
	}
	try {
		return { fonts: new Map(), layout: JSON.parse(text), ok: true };
	} catch {
		return { error: "The layout is not valid JSON", ok: false, status: 400 };
	}
}

async function parseMultipart(request: Request): Promise<Parsed> {
	const form = await request.formData();
	const layoutField = form.get("layout");
	if (typeof layoutField !== "string") {
		return {
			error: 'Send the layout as a text field named "layout"',
			ok: false,
			status: 400,
		};
	}
	const parsed = parseLayoutText(layoutField);
	if (!parsed.ok) {
		return parsed;
	}
	const files: [string, File][] = [];
	for (const [name, value] of form.entries()) {
		if (name === "layout") {
			continue;
		}
		if (!name.startsWith(FONT_FIELD) || typeof value === "string") {
			return { error: `Unexpected field ${name}`, ok: false, status: 400 };
		}
		if (value.size > HUD_LIMITS.fontBytes) {
			return tooLarge(`Font ${value.name}`, HUD_LIMITS.fontBytes);
		}
		files.push([name.slice(FONT_FIELD.length), value]);
	}
	if (files.length > HUD_LIMITS.fonts) {
		return {
			error: `At most ${HUD_LIMITS.fonts} font files`,
			ok: false,
			status: 400,
		};
	}
	const bytes = await Promise.all(
		files.map(async ([, file]) => new Uint8Array(await file.arrayBuffer()))
	);
	for (const [index, [id]] of files.entries()) {
		parsed.fonts.set(id, bytes[index] ?? new Uint8Array());
	}
	return parsed;
}

function parseRequest(request: Request): Promise<Parsed> | Parsed {
	const type = request.headers.get("content-type") ?? "";
	if (type.startsWith("multipart/form-data")) {
		return parseMultipart(request);
	}
	if (type.startsWith("application/json")) {
		return request.text().then(parseLayoutText);
	}
	return {
		error: "Send application/json or multipart/form-data",
		ok: false,
		status: 415,
	};
}

const NO_BASE =
	"This server has no TF2 HUD base yet (bun tools/hud-base/extract.ts)";

/**
 * The routes, over TF2's HUD base in this folder, opened on first use: the
 * server may start before the base is extracted.
 */
export function createHudRoutes(baseDir: string): Hono {
	let base: HudBase | undefined;
	let defaults: HudDefaults | undefined;
	const getBase = (): HudBase | undefined => {
		if (!(base || hudBaseExists(baseDir))) {
			return;
		}
		base ??= openHudBaseDir(baseDir);
		return base;
	};

	const routes = new Hono();

	routes.get("/catalogue", (c) => {
		const hudBase = getBase();
		if (!hudBase) {
			return c.json({ error: NO_BASE }, 503);
		}
		defaults ??= describeDefaults(hudBase);
		return c.json({
			defaults,
			schemaVersion: HUD_LAYOUT_VERSION,
			screens: HUD_SCREENS,
		});
	});

	// SECURITY PASS: compiling is public and CPU bound (font parsing, deflate);
	// it needs a per client rate limit (by IP, or by identity when signed in).
	routes.post(
		"/compile",
		bodyLimit({
			maxSize: HUD_LIMITS.bodyBytes,
			onError: (c) => c.json({ error: "The request is too large" }, 413),
		}),
		async (c) => {
			const parsed = await parseRequest(c.req.raw);
			if (!parsed.ok) {
				return c.json({ error: parsed.error }, parsed.status);
			}
			const result = hudLayoutSchema.safeParse(parsed.layout);
			if (!result.success) {
				const issues = result.error.issues
					.slice(0, HUD_LIMITS.issues)
					.map((issue) => ({
						message: issue.message,
						path: issue.path.join("."),
					}));
				return c.json({ error: "The layout is not valid", issues }, 400);
			}
			const layout: HudLayout = result.data;
			const hudBase = getBase();
			if (!hudBase) {
				return c.json({ error: NO_BASE }, 503);
			}
			try {
				const hud = compileHud(layout, { base: hudBase, fonts: parsed.fonts });
				return c.body(packHud(hud), 200, {
					"Cache-Control": "no-store",
					"Content-Disposition": `attachment; filename="${hud.folder}.zip"`,
					"Content-Type": "application/zip",
				});
			} catch (error) {
				if (error instanceof HudCompileError) {
					return c.json({ error: error.message }, 422);
				}
				throw error;
			}
		}
	);

	return routes;
}
