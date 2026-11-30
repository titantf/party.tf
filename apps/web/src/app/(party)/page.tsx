import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { LobbyView } from "@/components/party/lobby-view";

export const metadata: Metadata = { title: "party.tf, TF2 community tools" };

export default function Page() {
	return (
		<Frame>
			<LobbyView />
		</Frame>
	);
}
