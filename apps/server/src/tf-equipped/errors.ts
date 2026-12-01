// Every error of the equipped-items routes leaves the server in the
// contract's one shape, { error: { code, message } }, which clients parse with
// equippedErrorSchema. Messages are fixed text written here: no Steam URL,
// key or upstream error text ever reaches them.

import type { EquippedError, EquippedErrorCode } from "@party.tf/tf-equipped";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class EquippedProblem extends Error {
	readonly code: EquippedErrorCode;
	readonly status: ContentfulStatusCode;

	constructor(
		status: ContentfulStatusCode,
		code: EquippedErrorCode,
		message: string
	) {
		super(message);
		this.name = "EquippedProblem";
		this.status = status;
		this.code = code;
	}
}

interface GuardError {
	code: EquippedErrorCode;
	status: ContentfulStatusCode;
}

/** The HTTP errors the security guards throw, by status. */
const GUARD_ERRORS = new Map<number, GuardError>([
	[401, { code: "unauthorized", status: 401 }],
	[403, { code: "forbidden", status: 403 }],
	[429, { code: "rate_limited", status: 429 }],
]);

function problemResponse(
	c: Context,
	status: ContentfulStatusCode,
	code: EquippedErrorCode,
	message: string
): Response {
	const body: EquippedError = { error: { code, message } };
	return c.json(body, status);
}

/** The onError handler of the equipped-items routes. Unknown errors become a bare 500. */
export function handleEquippedError(error: Error, c: Context): Response {
	if (error instanceof EquippedProblem) {
		return problemResponse(c, error.status, error.code, error.message);
	}
	if (error instanceof HTTPException) {
		const guardError = GUARD_ERRORS.get(error.status);
		if (guardError) {
			return problemResponse(
				c,
				guardError.status,
				guardError.code,
				error.message
			);
		}
	}
	return problemResponse(c, 500, "internal", "Something went wrong");
}
