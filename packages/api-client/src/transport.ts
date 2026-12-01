// One fetch wrapper for every endpoint: builds the URL, sends the session
// cookie, turns error bodies into ApiError and checks each response against
// its schema, so a server change that breaks the contract fails loudly.

import { z } from "zod";

import {
	apiErrorBodySchema,
	type ErrorCode,
	type Issue,
} from "./contracts/common";

export interface ApiClientOptions {
	/** Server origin, such as NEXT_PUBLIC_SERVER_URL. */
	baseUrl: string;
	/** Swap in a fetch (server components, tests). Defaults to the global fetch. */
	fetch?: (url: string, init: RequestInit) => Promise<Response>;
	/**
	 * Extra headers on every request, such as forwarded cookies on the server
	 * side. A plain record, because HeadersInit is a DOM type and this package
	 * also runs on the server and in the native app.
	 */
	headers?: Readonly<Record<string, string>>;
}

export class ApiError extends Error {
	readonly code: ErrorCode;
	readonly issues: readonly Issue[];
	readonly status: number;

	constructor(
		status: number,
		code: ErrorCode,
		message: string,
		issues: readonly Issue[] = []
	) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.code = code;
		this.issues = issues;
	}
}

/** A value a query string can carry; undefined leaves the key out. */
export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
	body?: unknown;
	method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
	query?: Readonly<Record<string, QueryValue>>;
}

/** Sends requests to the API: json reads a body checked against its schema, send expects none. */
export interface Transport {
	json: <Schema extends z.ZodType>(
		path: string,
		schema: Schema,
		options?: RequestOptions
	) => Promise<z.output<Schema>>;
	send: (path: string, options?: RequestOptions) => Promise<void>;
}

function buildUrl(
	baseUrl: string,
	path: string,
	query: RequestOptions["query"]
): string {
	const url = new URL(path, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
	for (const [key, value] of Object.entries(query ?? {})) {
		if (value !== undefined) {
			url.searchParams.set(key, String(value));
		}
	}
	return url.toString();
}

async function toApiError(response: Response): Promise<ApiError> {
	const parsed = apiErrorBodySchema.safeParse(
		await response.json().catch(() => null)
	);
	if (parsed.success) {
		const { code, issues, message } = parsed.data.error;
		return new ApiError(response.status, code, message, issues);
	}
	return new ApiError(
		response.status,
		"internal",
		`Request failed with status ${response.status}`
	);
}

export function createTransport(options: ApiClientOptions): Transport {
	const fetchOk = async (
		path: string,
		{ body, method = "GET", query }: RequestOptions = {}
	): Promise<Response> => {
		const headers = new Headers(options.headers);
		if (body !== undefined) {
			headers.set("Content-Type", "application/json");
		}
		const send = options.fetch ?? fetch;
		const response = await send(buildUrl(options.baseUrl, path, query), {
			body: body === undefined ? undefined : JSON.stringify(body),
			credentials: "include",
			headers,
			method,
		});
		if (!response.ok) {
			throw await toApiError(response);
		}
		return response;
	};

	return {
		json: async (path, schema, requestOptions) =>
			z.parse(schema, await (await fetchOk(path, requestOptions)).json()),
		send: async (path, requestOptions) => {
			await fetchOk(path, requestOptions);
		},
	};
}
