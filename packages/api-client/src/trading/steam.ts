import { z } from "zod";

/** The SteamID64 of account id 0 in the public universe. */
const STEAM_ID64_BASE = 76_561_197_960_265_728n;
const MAX_ACCOUNT_ID = 0xff_ff_ff_ffn;

export const steamId64Schema = z
	.string()
	// abort: zod runs later checks after a failed one unless told not to, and
	// the account id check below needs digits.
	.regex(/^7656119\d{10}$/, { abort: true, error: "Not a SteamID64" })
	.refine((value) => {
		const accountId = BigInt(value) - STEAM_ID64_BASE;
		return accountId > 0n && accountId <= MAX_ACCOUNT_ID;
	}, "Not a SteamID64 in the public universe");

/** The 32-bit account id Steam uses in trade offer links ("partner="). */
export function steamIdToAccountId(steamId64: string): string {
	return String(BigInt(steamId64) - STEAM_ID64_BASE);
}

/** The SteamID64 of a 32-bit account id, as in a trade offer link's partner. */
export function accountIdToSteamId(accountId: string | number): string {
	return String(STEAM_ID64_BASE + BigInt(accountId));
}

const TRADE_OFFER_URL =
	/^https:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=(\d{1,10})&token=([A-Za-z0-9_-]{8})$/;

/**
 * A Steam trade offer link exactly as Steam writes it:
 * https://steamcommunity.com/tradeoffer/new/?partner=<account id>&token=<8 chars>
 */
export const tradeOfferUrlSchema = z
	.string()
	.trim()
	.max(200)
	.regex(TRADE_OFFER_URL, "Not a Steam trade offer link");

/** The account id a valid trade offer link points at. */
export function tradeOfferPartner(url: string): string | undefined {
	return TRADE_OFFER_URL.exec(url)?.[1];
}
