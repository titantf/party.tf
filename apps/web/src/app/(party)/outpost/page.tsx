import type { Metadata } from "next";

import { OutpostView } from "@/components/party/outpost-view";

export const metadata: Metadata = { title: "The Outpost, party.tf" };

export default function Page() {
	return <OutpostView />;
}
