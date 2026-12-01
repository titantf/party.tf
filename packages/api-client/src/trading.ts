// The Trading board API as a contract: every endpoint's method, path, who may
// call it, and the zod schemas of its input and response. The web client
// builds requests and parses responses from it; the server's route tests
// check responses against it. Schemas and types live in ./trading/* and are
// imported from there ("@party.tf/api-client/trading/listing"). Errors of
// every endpoint have the shape tradingErrorBodySchema (./trading/errors).

import { z } from "zod";

import {
	classifiedBrowseSchema,
	classifiedCreatedSchema,
	classifiedInputSchema,
	classifiedSchema,
	classifiedUpdateSchema,
	orderBookQuerySchema,
	orderBookSchema,
} from "./trading/classified";
import {
	catalogAttributesSchema,
	catalogItemSchema,
	catalogSearchSchema,
	inventoryQuerySchema,
	inventorySchema,
} from "./trading/items";
import {
	listingBrowseSchema,
	listingInputSchema,
	listingSchema,
	listingUpdateSchema,
} from "./trading/listing";
import {
	bumpResultSchema,
	minePostsSchema,
	reportInputSchema,
	reportQuerySchema,
	reportSchema,
	traderPageSchema,
	visibilityInputSchema,
	visibilityResultSchema,
} from "./trading/posts";
import { pageSchema } from "./trading/query";

/**
 * Who may call an endpoint. public: anyone; user: a signed-in user; steam: a
 * signed-in user with a linked Steam account; owner: the post's owner;
 * moderator: a board moderator.
 */
export type TradingAccess = "public" | "user" | "steam" | "owner" | "moderator";

interface EndpointSpec {
	access: TradingAccess;
	body?: z.ZodType;
	method: "GET" | "POST";
	/** Path below TRADING_BASE_PATH; ":name" parts are path parameters. */
	path: string;
	query?: z.ZodType;
	response: z.ZodType;
	/** The success status: 201 for endpoints that create, 200 otherwise. */
	status?: 200 | 201;
}

export type TradingEndpoint<E extends EndpointSpec = EndpointSpec> = Omit<
	E,
	"path" | "status"
> & {
	/** Full path below the server origin. */
	path: string;
	status: 200 | 201;
};

export const TRADING_BASE_PATH = "/api/trading";

function endpoint<const E extends EndpointSpec>(spec: E): TradingEndpoint<E> {
	return {
		...spec,
		path: `${TRADING_BASE_PATH}${spec.path}`,
		status: spec.status ?? 200,
	};
}

/** The endpoints listings and classifieds share, below `base`. */
function postEndpoints<T extends z.ZodType>(base: string, post: T) {
	return {
		bump: endpoint({
			access: "owner",
			method: "POST",
			path: `${base}/:id/bump`,
			response: bumpResultSchema,
		}),
		close: endpoint({
			access: "owner",
			method: "POST",
			path: `${base}/:id/close`,
			response: post,
		}),
		get: endpoint({
			access: "public",
			method: "GET",
			path: `${base}/:id`,
			response: post,
		}),
		mine: endpoint({
			access: "user",
			method: "GET",
			path: `${base}/mine`,
			query: minePostsSchema,
			response: pageSchema(post),
		}),
		report: endpoint({
			access: "user",
			body: reportInputSchema,
			method: "POST",
			path: `${base}/:id/report`,
			response: reportSchema,
			status: 201,
		}),
	};
}

export const tradingApi = {
	catalog: {
		attributes: endpoint({
			access: "public",
			method: "GET",
			path: "/items/attributes",
			response: catalogAttributesSchema,
		}),
		item: endpoint({
			access: "public",
			method: "GET",
			path: "/items/:defindex",
			response: catalogItemSchema,
		}),
		search: endpoint({
			access: "public",
			method: "GET",
			path: "/items",
			query: catalogSearchSchema,
			response: z.array(catalogItemSchema),
		}),
	},
	classifieds: {
		...postEndpoints("/classifieds", classifiedSchema),
		book: endpoint({
			access: "public",
			method: "GET",
			path: "/classifieds/book",
			query: orderBookQuerySchema,
			response: orderBookSchema,
		}),
		browse: endpoint({
			access: "public",
			method: "GET",
			path: "/classifieds",
			query: classifiedBrowseSchema,
			response: pageSchema(classifiedSchema),
		}),
		create: endpoint({
			access: "steam",
			body: classifiedInputSchema,
			method: "POST",
			path: "/classifieds",
			response: classifiedCreatedSchema,
			status: 201,
		}),
		matches: endpoint({
			access: "public",
			method: "GET",
			path: "/classifieds/:id/matches",
			response: z.array(classifiedSchema),
		}),
		update: endpoint({
			access: "owner",
			body: classifiedUpdateSchema,
			method: "POST",
			path: "/classifieds/:id",
			response: classifiedSchema,
		}),
	},
	inventory: endpoint({
		access: "steam",
		method: "GET",
		path: "/inventory",
		query: inventoryQuerySchema,
		response: inventorySchema,
	}),
	listings: {
		...postEndpoints("/listings", listingSchema),
		browse: endpoint({
			access: "public",
			method: "GET",
			path: "/listings",
			query: listingBrowseSchema,
			response: pageSchema(listingSchema),
		}),
		create: endpoint({
			access: "steam",
			body: listingInputSchema,
			method: "POST",
			path: "/listings",
			response: listingSchema,
			status: 201,
		}),
		update: endpoint({
			access: "owner",
			body: listingUpdateSchema,
			method: "POST",
			path: "/listings/:id",
			response: listingSchema,
		}),
	},
	moderation: {
		reports: endpoint({
			access: "moderator",
			method: "GET",
			path: "/moderation/reports",
			query: reportQuerySchema,
			response: pageSchema(reportSchema),
		}),
		visibility: endpoint({
			access: "moderator",
			body: visibilityInputSchema,
			method: "POST",
			path: "/moderation/posts/:id/visibility",
			response: visibilityResultSchema,
		}),
	},
	trader: endpoint({
		access: "public",
		method: "GET",
		path: "/traders/:steamId",
		response: traderPageSchema,
	}),
} as const;

const PATH_PARAMETER = /:(\w+)/g;

/** An endpoint path with its ":name" parameters filled in. */
export function tradingPath(
	path: string,
	params: Readonly<Record<string, string | number>> = {}
): string {
	return path.replace(PATH_PARAMETER, (_match, name: string) => {
		const value = params[name];
		if (value === undefined) {
			throw new Error(`Missing path parameter ${name} for ${path}`);
		}
		return encodeURIComponent(String(value));
	});
}
