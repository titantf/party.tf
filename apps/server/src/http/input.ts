// Reads request input through a zod schema. Anything that does not parse is a
// 400 with the schema's issues; nothing unvalidated reaches a handler.

import type { Context, MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { z } from "zod";

import { ApiProblem, errorResponse, zodIssues } from "./errors";

/** Parses value; issue paths start with pathPrefix when the value is one named field. */
function parseOrFail<Schema extends z.ZodType>(
	schema: Schema,
	value: unknown,
	what: string,
	pathPrefix: string[] = []
): z.infer<Schema> {
	const result = schema.safeParse(value);
	if (!result.success) {
		throw new ApiProblem(`Invalid ${what}`, {
			code: "validation",
			issues: zodIssues(result.error, pathPrefix),
		});
	}
	return result.data;
}

export async function readJson<Schema extends z.ZodType>(
	c: Context,
	schema: Schema
): Promise<z.infer<Schema>> {
	let body: unknown;
	try {
		body = await c.req.json();
	} catch (error) {
		throw new ApiProblem("The body is not valid JSON", {
			cause: error,
			code: "validation",
		});
	}
	return parseOrFail(schema, body, "request body");
}

export function readQuery<Schema extends z.ZodType>(
	c: Context,
	schema: Schema
): z.infer<Schema> {
	return parseOrFail(schema, c.req.query(), "query");
}

export function readParam<Schema extends z.ZodType>(
	c: Context,
	name: string,
	schema: Schema
): z.infer<Schema> {
	return parseOrFail(schema, c.req.param(name), name, [name]);
}

/** Refuses bodies over maxBytes with a 413, before they are read. */
export function limitBody(maxBytes: number): MiddlewareHandler {
	return bodyLimit({
		maxSize: maxBytes,
		onError: (c) =>
			errorResponse(
				c,
				"payload_too_large",
				`The body is larger than ${maxBytes} bytes`
			),
	});
}
