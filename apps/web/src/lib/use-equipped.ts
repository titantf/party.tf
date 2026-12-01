"use client";

// What a player has equipped in TF2, for the lobby's merc: the signed-in
// player's own loadout (no argument), or another player's by SteamID64 or
// by profile link or name. Answers are read with the shared contract
// (@party.tf/tf-equipped), so a malformed answer never reaches the stage.

import {
	type EquippedLookup,
	type EquippedState,
	fetchEquipped,
	isOwnLookup,
} from "@party.tf/tf-equipped";
import { useCallback, useEffect, useState } from "react";

import { authClient } from "./auth-client";

export interface UseEquipped {
	/** Read the backpack from Steam again, past the server's five-minute cache. */
	refresh: () => void;
	state: EquippedState;
}

export function useEquipped({
	profile,
	steamId,
}: EquippedLookup = {}): UseEquipped {
	const own = isOwnLookup({ profile, steamId });
	const session = authClient.useSession();
	const sessionPending = own && session.isPending;
	/** Whose session is asked for: a change of user reads again. */
	const userId = own ? (session.data?.user.id ?? null) : null;
	const [state, setState] = useState<EquippedState>({ kind: "loading" });
	const [round, setRound] = useState(0);
	const refresh = useCallback(() => setRound((value) => value + 1), []);

	useEffect(() => {
		if (sessionPending) {
			setState({ kind: "loading" });
			return;
		}
		if (own && !userId) {
			setState({ kind: "signed-out" });
			return;
		}
		const baseUrl = process.env.NEXT_PUBLIC_SERVER_URL;
		if (!baseUrl) {
			setState({
				kind: "missing",
				message: "NEXT_PUBLIC_SERVER_URL is not set",
				reason: "not_configured",
			});
			return;
		}
		setState({ kind: "loading" });
		const controller = new AbortController();
		fetchEquipped(
			{ profile, steamId },
			{ baseUrl, refresh: round > 0, signal: controller.signal }
		)
			.then(setState)
			.catch(() => {
				// Rejects only when aborted: a newer lookup owns the state.
			});
		return () => controller.abort();
	}, [own, profile, round, sessionPending, steamId, userId]);

	return { refresh, state };
}
