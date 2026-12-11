// Every API error leaves the server in one JSON shape, the apiErrorBodySchema
// the client parses: { error: { code, message, issues? } }.

import type {
	ApiErrorBody,
	ErrorCode,
	Issue,
} from "@party.tf/api-client/contracts/common";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";

/** The HTTP status each error code is answered with. */
const STATUS_BY_CODE: Record<ErrorCode, ContentfulStatusCode> = {
	conflict: 409,
	forbidden: 403,
	internal: 500,
	not_found: 404,
	payload_too_large: 413,
	quota_exceeded: 409,
	unauthorized: 401,
	validation: 400,
};

export interface ApiProblemOptions {
	cause?: unknown;
	code: ErrorCode;
	issues?: readonly Issue[];
}

/** An error the client is meant to see; errorResponse answers it with its code's status. */
export class ApiProblem extends Error {
	readonly code: ErrorCode;
	readonly issues: readonly Issue[] | undefined;

	constructor(message: string, { cause, code, issues }: ApiProblemOptions) {
		super(message, { cause });
		this.name = "ApiProblem";
		this.code = code;
		this.issues = issues;
	}
}

export const notFound = (what: string) =>
	new ApiProblem(`${what} not found`, { code: "not_found" });

export function zodIssues(
	error: z.ZodError,
	pathPrefix: readonly string[] = []
): Issue[] {
	return error.issues.map((issue) => ({
		message: issue.message,
		path: [...pathPrefix, ...issue.path.map(String)].join("."),
	}));
}

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
	400: "validation",
	401: "unauthorized",
	403: "forbidden",
	404: "not_found",
	409: "conflict",
	413: "payload_too_large",
};

export function errorResponse(
	c: Context,
	code: ErrorCode,
	message: string,
	issues?: readonly Issue[]
): Response {
	const body: ApiErrorBody = {
		error: { code, message, ...(issues ? { issues: [...issues] } : {}) },
	};
	return c.json(body, STATUS_BY_CODE[code]);
}

/** The onError handler for API routes. Unknown errors become a bare 500, their detail stays on the server. */
export function handleApiError(error: Error, c: Context): Response {
	if (error instanceof ApiProblem) {
		return errorResponse(c, error.code, error.message, error.issues);
	}
	if (error instanceof HTTPException) {
		const code = CODE_BY_STATUS[error.status];
		if (code) {
			return errorResponse(c, code, error.message);
		}
		return error.getResponse();
	}
	return errorResponse(c, "internal", "Something went wrong");
}
