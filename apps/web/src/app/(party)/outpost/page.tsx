import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { OutpostView } from "@/components/party/outpost-view";

export const metadata: Metadata = { title: "The Outpost, party.tf" };

export default function Page() {
	return (
		<Frame tool="outpost">
			<OutpostView />
		</Frame>
	);
}
