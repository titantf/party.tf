// SECURITY PASS: the guard interface the route files call. This file only
// stubs it; the security pass (Fable) replaces it with the real guards on
// Better Auth sessions and linked Steam accounts. Until then every guard
// throws, except under the test-only override below.

import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";

export interface SignedInUser {
	userId: string;
}

export interface SteamUser extends SignedInUser {
	steamId: string;
}

export interface OwnedDocument {
	ownerId: { toString: () => string } | string;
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

/** The signed-in user, or a 401 response. */
export function requireUser(_c: Context): Promise<SignedInUser> {
	if (testOverride) {
		const { user } = testOverride;
		if (!user) {
			throw new HTTPException(401, { message: "Sign in first" });
		}
		return Promise.resolve({ userId: user.userId });
	}
	return notImplemented("requireUser");
}

/** The signed-in user, or null for visitors. */
export function optionalUser(_c: Context): Promise<SignedInUser | null> {
	if (testOverride) {
		const { user } = testOverride;
		return Promise.resolve(user ? { userId: user.userId } : null);
	}
	return notImplemented("optionalUser");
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

/** Throws a 403 response when `doc` does not belong to `userId`. */
export function assertOwner(doc: OwnedDocument, userId: string): void {
	if (testOverride) {
		if (doc.ownerId.toString() !== userId) {
			throw new HTTPException(403, { message: "Not your post" });
		}
		return;
	}
	notImplemented("assertOwner");
}
