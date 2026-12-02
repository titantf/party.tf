"use client";

// HUD builder: every screen and element of TF2's HUD from the engine's
// catalogue, drawn where TF2 puts it; move, size and style everything, start
// from a preset, and download a HUD the server compiles for tf/custom.

import type { HudLayout } from "@party.tf/hud";
import { type ReactNode, useState } from "react";

import { useCatalogue } from "./hud-catalogue";
import { useDownload } from "./hud-download";
import { useFontFiles } from "./hud-fonts";
import { Presets } from "./hud-presets";
import { useBuilderState } from "./hud-state";
import { CatalogueStatus } from "./hud-status";
import { Workbench } from "./hud-workbench";
import { Subtabs } from "./parts";

const TABS = [
	{ id: "builder", name: "Builder" },
	{ id: "huds", name: "HUDs" },
] as const;

type Tab = (typeof TABS)[number]["id"];

export function HudBuilder() {
	const [tab, setTab] = useState<Tab>("builder");
	const { retry, state } = useCatalogue();
	const builder = useBuilderState();
	const files = useFontFiles();
	const download = useDownload(files);

	function loadPreset(layout: HudLayout) {
		builder.load(layout);
		setTab("builder");
	}

	let body: ReactNode;
	if (state.status !== "ready") {
		body = <CatalogueStatus onRetry={retry} state={state} />;
	} else if (tab === "huds") {
		body = <Presets catalogue={state.catalogue} onLoad={loadPreset} />;
	} else {
		body = (
			<Workbench
				builder={builder}
				catalogue={state.catalogue}
				download={download}
				files={files}
			/>
		);
	}

	return (
		<div className="pt-view">
			<Subtabs at={tab} onPick={setTab} tabs={TABS} />
			{body}
		</div>
	);
}
