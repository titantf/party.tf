"use client";

import type { Loadout } from "@party.tf/api-client/contracts/loadout";
import { STOCK_SCOUT_PAYLOAD } from "@party.tf/api-client/contracts/loadout-samples";
import { ApiError } from "@party.tf/api-client/transport";
import { Button } from "@party.tf/ui/components/button";
import { useCallback, useState } from "react";

import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

const STOCK_SCOUT: Loadout["CreateInput"] = {
	name: "Stock Scout",
	payload: STOCK_SCOUT_PAYLOAD,
	visibility: "unlisted",
};

type CheckResult =
	| { state: "idle" }
	| { state: "running" }
	| { mine: Loadout["Page"]; read: Loadout["Detail"]; state: "done" }
	| { message: string; state: "failed" };

function describeError(error: unknown): string {
	if (error instanceof ApiError) {
		const issues = error.issues
			.map((issue) => `${issue.path}: ${issue.message}`)
			.join("; ");
		return `${error.status} ${error.code}: ${error.message}${issues ? ` (${issues})` : ""}`;
	}
	return error instanceof Error ? error.message : String(error);
}

export default function LoadoutsCheck() {
	const { data: session, isPending } = authClient.useSession();
	const [result, setResult] = useState<CheckResult>({ state: "idle" });

	const runCheck = useCallback(async () => {
		setResult({ state: "running" });
		try {
			const created = await api.loadouts.create(STOCK_SCOUT);
			const [read, mine] = await Promise.all([
				api.loadouts.get(created.slug),
				api.loadouts.listMine(),
			]);
			setResult({ mine, read, state: "done" });
		} catch (error) {
			setResult({ message: describeError(error), state: "failed" });
		}
	}, []);

	if (isPending) {
		return <p className="p-4">Checking the session...</p>;
	}

	return (
		<div className="flex flex-col gap-4 p-4">
			<h1 className="font-bold text-xl">Loadouts API check</h1>
			<p data-testid="session">
				{session?.user
					? `Signed in as ${session.user.name}`
					: "Signed out: sign in at /login first"}
			</p>
			<Button
				disabled={result.state === "running"}
				onClick={runCheck}
				type="button"
			>
				Save a Stock Scout loadout and read it back
			</Button>
			{result.state === "failed" && (
				<p className="text-destructive" data-testid="result">
					{result.message}
				</p>
			)}
			{result.state === "done" && (
				<div data-testid="result">
					<p>
						Saved and read back {result.read.name} at slug{" "}
						<code>{result.read.slug}</code>, owner {result.read.owner.name},{" "}
						{result.read.payload.items.length} items.
					</p>
					<p>
						My loadouts on page 1: {result.mine.items.length}
						{result.mine.hasMore ? " and more" : ""}.
					</p>
				</div>
			)}
		</div>
	);
}
