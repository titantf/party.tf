import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { HomeView } from "@/components/party/home-view";

export const metadata: Metadata = { title: "party.tf, TF2 community tools" };

export default function Page() {
	return (
		<Frame>
			<HomeView />
		</Frame>
	);
}
