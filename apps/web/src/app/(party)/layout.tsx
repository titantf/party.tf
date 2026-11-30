// The four tools and the rec room share one set of stylesheets. Each page
// renders the frame itself, so it can tell the frame which tool it is.

import "@/styles/party/tokens.css";
import "@/styles/party/frame.css";
import "@/styles/party/page.css";
import "@/styles/party/parts.css";
import "@/styles/party/items.css";
import "@/styles/party/cards.css";
import "@/styles/party/home.css";
import "@/styles/party/loadouts.css";
import "@/styles/party/sfm.css";
import "@/styles/party/sfm-screen.css";
import "@/styles/party/hud.css";
import "@/styles/party/hud-panel.css";
import "@/styles/party/trading.css";

export default function PartyLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return children;
}
