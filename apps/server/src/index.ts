import { devToolsMiddleware } from "@ai-sdk/devtools";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { EQUIPPED_API_PATH } from "@party.tf/tf-equipped";
import {
	convertToModelMessages,
	createUIMessageStreamResponse,
	streamText,
	toUIMessageStream,
	wrapLanguageModel,
} from "ai";
import { initLogger } from "evlog";
import { createAILogger, createEvlogIntegration } from "evlog/ai";
import {
	type BetterAuthInstance,
	createAuthMiddleware,
} from "evlog/better-auth";
import { createFsDrain } from "evlog/fs";
import { type EvlogVariables, evlog } from "evlog/hono";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { createApi } from "./api";
import { createFileCatalog } from "./catalog/item-catalog";
import { ENV } from "./env.server";
import { createHudRoutes } from "./routes/hud";
import { auth } from "./services";
import { createEquippedApi } from "./tf-equipped";
import { createTradingDeps } from "./trading/context";
import { tradingRoutes } from "./trading/routes";

initLogger({
	env: { service: "party.tf-server" },
});

const identifyUser = createAuthMiddleware(auth as BetterAuthInstance, {
	exclude: ["/api/auth/**"],
	maskEmail: true,
});

const DEFAULT_AI_MODEL = "google/gemini-3.8-flash";
const openrouter = createOpenRouter({ apiKey: ENV.OPENROUTER_API_KEY });

const app = new Hono<EvlogVariables>();

app.use(
	evlog({
		drain: process.env.NODE_ENV === "production" ? undefined : createFsDrain(),
	})
);
app.use("*", async (c, next) => {
	await identifyUser(c.get("log"), c.req.raw.headers, c.req.path);
	await next();
});

app.use(
	"/*",
	cors({
		allowHeaders: ["Content-Type", "Authorization"],
		allowMethods: ["GET", "POST", "OPTIONS"],
		credentials: true,
		origin: ENV.CORS_ORIGIN,
	})
);

app.on(["POST", "GET"], "/api/auth/*", async (c) => auth.handler(c.req.raw));

app.route("/api/hud", createHudRoutes(ENV.HUD_BASE_DIR));
app.route("/api", createApi({ catalog: createFileCatalog(ENV.TF_ASSETS_DIR) }));
app.route(
	"/api/trading",
	tradingRoutes(await createTradingDeps(ENV.TF_ASSETS_DIR))
);
app.route(EQUIPPED_API_PATH, createEquippedApi({ key: ENV.STEAM_API_KEY }));

const nativeAppUrl = "party.tf://";
const allowedNativeProtocols = new Set([
	"exp:",
	new URL(nativeAppUrl).protocol,
]);

app.get("/polar/success", (c) => {
	const requestUrl = new URL(c.req.url);
	const returnUrl = requestUrl.searchParams.get("returnUrl") || nativeAppUrl;

	let redirectUrl: URL;
	try {
		redirectUrl = new URL(returnUrl);
	} catch {
		return c.text("Invalid return URL", 400);
	}

	if (!allowedNativeProtocols.has(redirectUrl.protocol)) {
		return c.text("Invalid return URL", 400);
	}

	return c.redirect(redirectUrl.toString(), 302);
});

app.post("/ai", async (c) => {
	const body = await c.req.json();
	const uiMessages = body.messages || [];
	const ai = createAILogger(c.get("log"));
	const model = wrapLanguageModel({
		middleware: devToolsMiddleware(),
		model: openrouter(ENV.OPENROUTER_MODEL ?? DEFAULT_AI_MODEL),
	});
	const result = streamText({
		messages: await convertToModelMessages(uiMessages),
		model: ai.wrap(model),
		telemetry: {
			integrations: [createEvlogIntegration(ai)],
			isEnabled: true,
		},
	});

	return createUIMessageStreamResponse({
		stream: toUIMessageStream({ stream: result.stream }),
	});
});

app.get("/", (c) => c.text("OK"));

export default app;
