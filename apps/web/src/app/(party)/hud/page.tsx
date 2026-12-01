import type { Metadata } from "next";

import { HudView } from "@/components/party/hud-view";

export const metadata: Metadata = { title: "HUD builder, party.tf" };

export default function Page() {
	return <HudView />;
}
