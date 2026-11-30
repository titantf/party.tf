"use client";
import { Button } from "@party.tf/ui/components/button";
import type { models } from "@polar-sh/sdk/2026-10";

import { authClient } from "@/lib/auth-client";

const openCustomerPortal = async () => await authClient.customer.portal();
const startProCheckout = async () => await authClient.checkout({ slug: "pro" });

export default function Dashboard({
	customerState,
}: {
	customerState: models.CustomerState | null | undefined;
	session: typeof authClient.$Infer.Session;
}) {
	const hasProSubscription =
		(customerState?.active_subscriptions?.length ?? 0) > 0;

	return (
		<>
			<p>Plan: {hasProSubscription ? "Pro" : "Free"}</p>
			{hasProSubscription ? (
				<Button onClick={openCustomerPortal}>Manage Subscription</Button>
			) : (
				<Button onClick={startProCheckout}>Upgrade to Pro</Button>
			)}
		</>
	);
}
