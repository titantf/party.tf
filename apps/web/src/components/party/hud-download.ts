// Download HUD: the layout is checked with the engine's own schema, posted
// with its uploaded fonts to the compiler, and the zip it answers is saved.
// While it runs the button says so; a refusal shows the server's message.

import { type HudLayout, hudLayoutSchema } from "@party.tf/hud";
import { useState } from "react";

import { compileLayout, saveFile } from "./hud-api";
import type { FontFiles } from "./hud-fonts";
import { fontName } from "./hud-look";
import { issueText } from "./hud-stored";

export type DownloadState =
	| { status: "idle" }
	| { status: "busy" }
	| { message: string; status: "failed" }
	| { name: string; status: "saved" };

export function useDownload(fonts: FontFiles) {
	const [state, setState] = useState<DownloadState>({ status: "idle" });

	async function download(layout: HudLayout) {
		const checked = hudLayoutSchema.safeParse(layout);
		if (!checked.success) {
			setState({
				message: issueText(checked.error.issues),
				status: "failed",
			});
			return;
		}
		const [missing] = fonts.missing(checked.data);
		if (missing) {
			setState({
				message: `Upload ${fontName(missing)} again: this browser no longer has the file`,
				status: "failed",
			});
			return;
		}
		setState({ status: "busy" });
		try {
			const zip = await compileLayout(
				checked.data,
				fonts.uploads(checked.data)
			);
			saveFile(zip.blob, zip.name);
			setState({ name: zip.name, status: "saved" });
		} catch (error) {
			setState({
				message: error instanceof Error ? error.message : "The download failed",
				status: "failed",
			});
		}
	}

	return { download, state };
}
