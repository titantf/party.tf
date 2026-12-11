import type { Metadata } from "next";

import { SfmView } from "@/components/party/sfm-view";

export const metadata: Metadata = { title: "Easy SFM, party.tf" };

export default function Page() {
	return <SfmView />;
}
