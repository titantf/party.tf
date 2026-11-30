import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { LoadoutsView } from "@/components/party/loadouts-view";

export const metadata: Metadata = { title: "Loadouts, party.tf" };

export default function Page() {
	return (
		<Frame tool="loadouts">
			<LoadoutsView />
		</Frame>
	);
}
