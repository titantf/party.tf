// SECURITY PASS: the guard the equipped-items routes call to read the
// session. This file only stubs it; the security pass replaces it with the
// real guard on Better Auth sessions and linked Steam accounts (the same
// interface as the creations guards on feat/loadouts-api). Until then the
// guard throws, except under the test-only override below.

import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";

export interface SignedInUser {
	userId: string;
}

export interface SteamUser extends SignedInUser {
	steamId: string;
}

/** TEST ONLY. The user route tests act as; never set outside tests. */
interface TestUser {
	steamId?: string;
	userId: string;
}

let testOverride: { user: TestUser | null } | null = null;

function notImplemented(guard: string): never {
	throw new Error(`${guard} is not implemented (SECURITY PASS)`);
}

/**
 * TEST ONLY: act as `user` (or as a signed-out visitor with null) in route
 * tests. Refuses to run in production.
 */
export function setTestUser(user: TestUser | null): void {
	if (process.env.NODE_ENV === "production") {
		throw new Error("setTestUser is test-only");
	}
	testOverride = { user };
}

/** TEST ONLY: remove the override set by setTestUser. */
export function clearTestUser(): void {
	testOverride = null;
}

/** The signed-in user with a linked Steam account, or a 401 or 403 response. */
export function requireSteamUser(_c: Context): Promise<SteamUser> {
	if (testOverride) {
		const { user } = testOverride;
		if (!user) {
			throw new HTTPException(401, { message: "Sign in first" });
		}
		if (!user.steamId) {
			throw new HTTPException(403, { message: "Link a Steam account first" });
		}
		return Promise.resolve({ steamId: user.steamId, userId: user.userId });
	}
	return notImplemented("requireSteamUser");
}
