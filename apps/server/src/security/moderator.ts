// SECURITY PASS: the moderator guard of the Trading board's moderation
// routes. The fixed guard interface (guards.ts) has no role check, so this
// stub sits next to it for the security pass to implement (for example on a
// Better Auth admin role). Until then it throws, except under the test-only
// override below.

import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";

import { requireUser, type SignedInUser } from "./guards";

let testModerators: ReadonlySet<string> | null = null;

/** TEST ONLY: treat these user ids as moderators. Refuses to run in production. */
export function setTestModerators(userIds: readonly string[] | null): void {
	if (process.env.NODE_ENV === "production") {
		throw new Error("setTestModerators is test-only");
	}
	testModerators = userIds ? new Set(userIds) : null;
}

/** A signed-in moderator, or a 401 or 403 response. */
export async function requireModerator(c: Context): Promise<SignedInUser> {
	if (!testModerators) {
		throw new Error("requireModerator is not implemented (SECURITY PASS)");
	}
	const user = await requireUser(c);
	if (!testModerators.has(user.userId)) {
		throw new HTTPException(403, { message: "Moderators only" });
	}
	return user;
}
