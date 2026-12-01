import { describe, expect, test } from "bun:test";

import { ZodError, z } from "zod";

import { type ApiClientOptions, ApiError, createTransport } from "./transport";

interface SentRequest {
	init: RequestInit;
	url: string;
}

const okSchema = z.object({ ok: z.literal(true) });

/**
 * A transport over a stand-in network that records each request and answers
 * with `reply`. Options override the default base URL or add headers.
 */
function fakeServer(
	reply: () => Response,
	options: Partial<ApiClientOptions> = {}
) {
	const sent: SentRequest[] = [];
	const request = createTransport({
		baseUrl: "https://a.test",
		fetch: (url, init) => {
			sent.push({ init, url });
			return Promise.resolve(reply());
		},
		...options,
	});
	/** What a read of `api/x` rejects with. */
	const failure = () =>
		request.json("api/x", okSchema).catch((caught: unknown) => caught);
	return { failure, request, sent };
}

describe("transport", () => {
	test("builds the URL, sends JSON with the session cookie, and checks the answer", async () => {
		const server = fakeServer(() => Response.json({ ok: true }), {
			baseUrl: "https://api.party.test",
			headers: { "X-Trace": "1" },
		});
		const result = await server.request.json("api/loadouts", okSchema, {
			body: { name: "x" },
			method: "POST",
			query: { class: "spy", page: 2, sort: undefined },
		});
		expect(result).toEqual({ ok: true });
		const [sent] = server.sent;
		expect(sent?.url).toBe(
			"https://api.party.test/api/loadouts?class=spy&page=2"
		);
		expect(sent?.init.credentials).toBe("include");
		expect(sent?.init.body).toBe('{"name":"x"}');
		const headers = new Headers(sent?.init.headers);
		expect(headers.get("Content-Type")).toBe("application/json");
		expect(headers.get("X-Trace")).toBe("1");
	});

	test("keeps a base path and sends no body or content type on reads", async () => {
		const server = fakeServer(() => new Response(null, { status: 204 }), {
			baseUrl: "https://party.test/backend",
		});
		await server.request.send("api/loadouts/AbCdEfGhIj", { method: "DELETE" });
		const [sent] = server.sent;
		expect(sent?.url).toBe(
			"https://party.test/backend/api/loadouts/AbCdEfGhIj"
		);
		expect(sent?.init.body).toBeUndefined();
		expect(new Headers(sent?.init.headers).has("Content-Type")).toBe(false);
	});

	test("turns an error body into ApiError with its code and issues", async () => {
		const server = fakeServer(() =>
			Response.json(
				{
					error: {
						code: "validation",
						issues: [{ message: "Required", path: "name" }],
						message: "Invalid request body",
					},
				},
				{ status: 400 }
			)
		);
		const error = await server.failure();
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			code: "validation",
			issues: [{ message: "Required", path: "name" }],
			message: "Invalid request body",
			status: 400,
		});
	});

	test("an error without the API's error shape is an internal ApiError", async () => {
		const server = fakeServer(
			() => new Response("<html>Bad gateway</html>", { status: 502 })
		);
		const error = await server.failure();
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ code: "internal", status: 502 });
	});

	test("an answer that breaks the contract fails loudly", async () => {
		const server = fakeServer(() => Response.json({ ok: "yes" }));
		expect(await server.failure()).toBeInstanceOf(ZodError);
	});
});
