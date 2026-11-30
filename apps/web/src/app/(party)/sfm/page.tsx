import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { SfmView } from "@/components/party/sfm-view";

export const metadata: Metadata = { title: "Easy SFM, party.tf" };

export default function Page() {
	return (
		<Frame tool="sfm">
			<SfmView />
		</Frame>
	);
}
