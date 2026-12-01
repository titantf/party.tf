// The lobby and the four tools share one frame and one set of stylesheets.
// The frame stays up while the screen inside it changes, as a game's menu
// does: nothing reloads, and the room behind pans to the next station.

import { Frame } from "@/components/party/frame";
import { MenuProvider } from "@/components/party/menu";

import "@/styles/party/tokens.css";
import "@/styles/party/frame.css";
import "@/styles/party/parts.css";
import "@/styles/party/panels.css";
import "@/styles/party/items.css";
import "@/styles/party/cards.css";
import "@/styles/party/stage.css";
import "@/styles/party/lobby.css";
import "@/styles/party/loadouts.css";
import "@/styles/party/sfm.css";
import "@/styles/party/sfm-screen.css";
import "@/styles/party/sfm-clips.css";
import "@/styles/party/hud.css";
import "@/styles/party/hud-kit.css";
import "@/styles/party/hud-panel.css";
import "@/styles/party/outpost.css";
import "@/styles/party/outpost-thread.css";

export default function PartyLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<MenuProvider>
			<Frame>{children}</Frame>
		</MenuProvider>
	);
}
