// Request parsing and error responses for the trading routes. Every input is
// read through a zod schema from @party.tf/api-client/trading, and every
// expected error leaves as a TradingErrorBody.

import type {
	TradingErrorBody,
	TradingErrorCode,
	TradingIssue,
} from "@party.tf/api-client/trading/errors";
import { objectIdSchema } from "@party.tf/api-client/trading/posts";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";

/** Request bodies above this size are refused before they are parsed. */
export const MAX_BODY_BYTES = 64 * 1024;

/** What a TradingError carries besides its message, as Error's own options do. */
export interface TradingErrorOptions extends ErrorOptions {
	code: TradingErrorCode;
	issues?: readonly TradingIssue[];
	/** When the client may try again (cooldowns, rate limits). */
	retryAt?: Date;
	status: ContentfulStatusCode;
}

/** A failed rule, sent to the client as a TradingErrorBody. */
export class TradingError extends Error {
	readonly code: TradingErrorCode;
	readonly issues: readonly TradingIssue[] | undefined;
	readonly retryAt: Date | undefined;
	readonly status: ContentfulStatusCode;

	constructor(message: string, options: TradingErrorOptions) {
		super(message, { cause: options.cause });
		this.name = "TradingError";
		this.code = options.code;
		this.issues = options.issues;
		this.retryAt = options.retryAt;
		this.status = options.status;
	}
}

export function notFound(what: string): TradingError {
	return new TradingError(`${what} not found`, {
		code: "not_found",
		status: 404,
	});
}

/** A 400 for input that parses but breaks a rule, pointing at one field. */
export function invalidInput(message: string, path = ""): TradingError {
	return new TradingError(message, {
		code: "validation",
		issues: [{ message, path }],
		status: 400,
	});
}

function parsed<T extends z.ZodType>(
	schema: T,
	value: unknown,
	what: string
): z.infer<T> {
	const result = schema.safeParse(value);
	if (result.success) {
		return result.data;
	}
	throw new TradingError(`Invalid ${what}`, {
		code: "validation",
		issues: result.error.issues.map((issue) => ({
			message: issue.message,
			path: issue.path.map(String).join("."),
		})),
		status: 400,
	});
}

function tooLarge(): TradingError {
	return new TradingError(`The body is larger than ${MAX_BODY_BYTES} bytes`, {
		code: "payload_too_large",
		status: 413,
	});
}

export async function parseBody<T extends z.ZodType>(
	c: Context,
	schema: T
): Promise<z.infer<T>> {
	if (Number(c.req.header("content-length") ?? "0") > MAX_BODY_BYTES) {
		throw tooLarge();
	}
	const bytes = await c.req.arrayBuffer();
	if (bytes.byteLength > MAX_BODY_BYTES) {
		throw tooLarge();
	}
	let json: unknown;
	try {
		json = JSON.parse(new TextDecoder().decode(bytes));
	} catch (error) {
		throw new TradingError("The body is not valid JSON", {
			cause: error,
			code: "validation",
			status: 400,
		});
	}
	return parsed(schema, json, "request body");
}

export function parseQuery<T extends z.ZodType>(
	c: Context,
	schema: T
): z.infer<T> {
	return parsed(schema, c.req.query(), "query");
}

export function parseParam<T extends z.ZodType>(
	c: Context,
	name: string,
	schema: T
): z.infer<T> {
	return parsed(schema, c.req.param(name), name);
}

/** A route's ":id" parameter as a MongoDB id; anything else is a 404. */
export function parseId(c: Context, what: string): string {
	const result = objectIdSchema.safeParse(c.req.param("id"));
	if (!result.success) {
		throw notFound(what);
	}
	return result.data;
}

const CODE_BY_STATUS: Partial<Record<number, TradingErrorCode>> = {
	400: "validation",
	401: "unauthorized",
	403: "forbidden",
	404: "not_found",
	409: "conflict",
	413: "payload_too_large",
};

function errorBody(
	code: TradingErrorCode,
	message: string,
	issues?: readonly TradingIssue[],
	retryAt?: Date
): TradingErrorBody {
	return {
		error: {
			code,
			message,
			...(issues ? { issues: [...issues] } : {}),
			...(retryAt ? { retryAt: retryAt.toISOString() } : {}),
		},
	};
}

/**
 * The onError handler of the trading routes. Errors it does not know are
 * thrown on to the server's own handler, which logs them and answers 500
 * without their detail.
 */
export function tradingErrorResponse(error: Error, c: Context): Response {
	if (error instanceof TradingError) {
		if (error.retryAt) {
			const seconds = Math.ceil((error.retryAt.getTime() - Date.now()) / 1000);
			c.header("Retry-After", String(Math.max(1, seconds)));
		}
		return c.json(
			errorBody(error.code, error.message, error.issues, error.retryAt),
			error.status
		);
	}
	if (error instanceof HTTPException) {
		const code = CODE_BY_STATUS[error.status];
		if (code) {
			return c.json(errorBody(code, error.message), error.status);
		}
		return error.getResponse();
	}
	throw error;
}
