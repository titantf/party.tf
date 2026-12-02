import type { Metadata } from "next";

import { HudBuilder } from "@/components/party/hud-builder";

// hud.css, hud-kit.css and hud-panel.css load with the party layout.
import "@/styles/party/hud-game.css";
import "@/styles/party/hud-style.css";

export const metadata: Metadata = { title: "HUD builder, party.tf" };

export default function Page() {
	return <HudBuilder />;
}
