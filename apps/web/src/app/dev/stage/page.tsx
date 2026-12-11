import { isTfClass } from "@party.tf/stage";
import type { Metadata } from "next";

import { StagePlayground } from "./stage-playground";

export const metadata: Metadata = {
	robots: { follow: false, index: false },
	title: "Stage (dev) | party.tf",
};

export default async function StageDevPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const { class: wanted } = await searchParams;
	const first =
		typeof wanted === "string" && isTfClass(wanted) ? wanted : "soldier";
	return <StagePlayground first={first} />;
}
