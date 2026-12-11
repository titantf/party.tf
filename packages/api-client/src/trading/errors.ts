// The one JSON shape every trading API error has:
// { error: { code, message, issues?, retryAt? } }. The general codes are the
// ones the other party.tf APIs use; the rest name trading rules a screen
// explains to the trader.

import { z } from "zod";

export const TRADING_ERROR_CODES = [
	"validation",
	"unauthorized",
	"forbidden",
	"not_found",
	"conflict",
	"payload_too_large",
	"internal",
	/** The post was bumped less than BUMP_COOLDOWN_MS ago; see retryAt. */
	"bump_cooldown",
	/** The trader has the most live posts of this kind allowed. */
	"limit_reached",
	/** An item is no longer in the trader's backpack, or is not tradable. */
	"item_unavailable",
	/** Steam answered that the backpack is private. */
	"inventory_private",
	/** Steam is rate limiting the board's requests; see retryAt. */
	"steam_rate_limited",
	/** Steam did not answer, or answered with something unreadable. */
	"steam_unavailable",
] as const;
export const tradingErrorCodeSchema = z.enum(TRADING_ERROR_CODES);
export type TradingErrorCode = z.infer<typeof tradingErrorCodeSchema>;

export const tradingIssueSchema = z.object({
	message: z.string(),
	/** Dotted path of the field, empty for the whole input. */
	path: z.string(),
});
export type TradingIssue = z.infer<typeof tradingIssueSchema>;

export const tradingErrorBodySchema = z.object({
	error: z.object({
		code: tradingErrorCodeSchema,
		issues: z.array(tradingIssueSchema).optional(),
		message: z.string(),
		/** When the request may be tried again (bump cooldown, Steam limits). */
		retryAt: z.iso.datetime().optional(),
	}),
});
export type TradingErrorBody = z.infer<typeof tradingErrorBodySchema>;
