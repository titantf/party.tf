import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { HudView } from "@/components/party/hud-view";

export const metadata: Metadata = { title: "HUD builder, party.tf" };

export default function Page() {
	return (
		<Frame tool="hud">
			<HudView />
		</Frame>
	);
}
