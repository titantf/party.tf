import type { Metadata } from "next";

import { SfmPlayground } from "./sfm-playground";

export const metadata: Metadata = {
	robots: { follow: false, index: false },
	title: "Easy SFM (dev) | party.tf",
};

export default function SfmDevPage() {
	return <SfmPlayground />;
}
