import type { Metadata } from "next";

import { LoadoutsView } from "@/components/party/loadouts-view";

export const metadata: Metadata = { title: "Loadouts, party.tf" };

export default function Page() {
	return <LoadoutsView />;
}
