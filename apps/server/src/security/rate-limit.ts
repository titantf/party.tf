// SECURITY PASS: rate limits. Routes that spend an outside quota (the Steam
// Web API allows 100,000 calls a day per key) put this middleware first,
// named by the quota they share. This file only stubs it and lets every
// request through; the security pass replaces it with real per-client
// limits that answer 429 with the "rate_limited" error code.

import type { MiddlewareHandler } from "hono";

export function rateLimit(_bucket: string): MiddlewareHandler {
	return async (_c, next) => {
		await next();
	};
}
