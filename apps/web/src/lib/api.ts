import { createApiClient } from "@party.tf/api-client";

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL;
if (!serverUrl) {
	throw new Error("NEXT_PUBLIC_SERVER_URL is not set");
}

/**
 * The party.tf API from the browser. Requests go to the server origin with the
 * Better Auth session cookie (credentials: "include"), the same way authClient
 * reaches it.
 */
export const api = createApiClient({ baseUrl: serverUrl });
