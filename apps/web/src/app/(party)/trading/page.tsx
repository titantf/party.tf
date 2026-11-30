import type { Metadata } from "next";

import { Frame } from "@/components/party/frame";
import { TradingView } from "@/components/party/trading-view";

export const metadata: Metadata = { title: "Trading, party.tf" };

export default function Page() {
	return (
		<Frame tool="trading">
			<TradingView />
		</Frame>
	);
}
