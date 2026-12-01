import {
	steamIdToAccountId,
	tradeOfferPartner,
} from "@party.tf/api-client/trading/steam";

import { invalidInput } from "../http";

/**
 * A trade offer link on a post must open a trade with the poster's own Steam
 * account (the one the guard returned), not someone else's.
 */
export function assertOwnOfferLink(
	url: string,
	steamId: string,
	path = "tradeOfferUrl"
): void {
	if (tradeOfferPartner(url) !== steamIdToAccountId(steamId)) {
		throw invalidInput(
			"This trade offer link belongs to another Steam account",
			path
		);
	}
}
