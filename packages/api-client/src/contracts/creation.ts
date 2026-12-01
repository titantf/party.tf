// The one contract every creation kind (loadout, HUD, SFM scene) is built from.
// A kind supplies its payload in two parts: the preview fields that list
// pages show, and the body fields that only the full document carries. Every
// request and response schema is derived here, so the three kinds cannot drift.

import { z } from "zod";

import {
	browseSortSchema,
	type CreationKind,
	creationNameSchema,
	objectIdSchema,
	pageOf,
	pageQuerySchema,
	slugSchema,
	visibilitySchema,
} from "./common";

export interface CreationLimits {
	/** Most documents of this kind one user may own. */
	maxPerOwner: number;
	/** Largest accepted request body in bytes, the payload plus a small envelope. */
	maxRequestBytes: number;
}

/**
 * Browse filters travel in the query string, so each one reads as an optional
 * string. The constraint also lets generic code send a parsed browse query.
 */
export type FilterShape = Record<string, z.ZodType<string | undefined>>;

export interface CreationContractDefinition<
	Kind extends CreationKind,
	Preview extends z.ZodRawShape,
	Body extends z.ZodRawShape,
	Filters extends FilterShape,
> {
	/** Payload fields that only the full document carries. */
	body: Body;
	/** Optional browse filters, all matched against the payload. */
	filters: Filters;
	kind: Kind;
	limits: CreationLimits;
	/** URL segment under /api, such as "loadouts". */
	path: string;
	/** Payload fields shown in list pages. */
	preview: Preview;
}

const ownerSchema = z.object({
	id: objectIdSchema,
	/** Null when the account no longer exists. */
	name: z.string().nullable(),
});

const forkSourceSchema = z.object({
	name: z.string(),
	slug: slugSchema,
});

export function defineCreationContract<
	Kind extends CreationKind,
	Preview extends z.ZodRawShape,
	Body extends z.ZodRawShape,
	Filters extends FilterShape,
>(definition: CreationContractDefinition<Kind, Preview, Body, Filters>) {
	const previewPayload = z.object(definition.preview).strict();
	const payload = z
		.object({ ...definition.preview, ...definition.body })
		.strict();

	const meta = z.object({
		createdAt: z.iso.datetime(),
		/** Shown only while the source is public, so a fork never reveals a hidden original. */
		forkedFrom: forkSourceSchema.nullable(),
		id: objectIdSchema,
		kind: z.literal(definition.kind),
		name: z.string(),
		owner: ownerSchema,
		saveCount: z.number().int().min(0),
		slug: slugSchema,
		updatedAt: z.iso.datetime(),
		visibility: visibilitySchema,
	});

	const summary = meta.extend({ payload: previewPayload });
	const detail = meta.extend({ payload, savedByMe: z.boolean() });

	return {
		browseQuery: pageQuerySchema.extend({
			sort: browseSortSchema.default("new"),
			...definition.filters,
		}),
		createInput: z
			.object({
				name: creationNameSchema,
				payload,
				visibility: visibilitySchema.default("private"),
			})
			.strict(),
		detail,
		forkInput: z
			.object({
				name: creationNameSchema.optional(),
				visibility: visibilitySchema.default("private"),
			})
			.strict(),
		kind: definition.kind,
		limits: definition.limits,
		listQuery: pageQuerySchema,
		page: pageOf(summary),
		path: definition.path,
		payload,
		previewKeys: Object.keys(definition.preview),
		summary,
		updateInput: z
			.object({
				name: creationNameSchema.optional(),
				payload: payload.optional(),
				visibility: visibilitySchema.optional(),
			})
			.strict()
			.refine(
				(input) =>
					input.name !== undefined ||
					input.payload !== undefined ||
					input.visibility !== undefined,
				{ message: "Nothing to update" }
			),
	};
}

/**
 * What code generic over every kind may rely on. Built with no filters, so a
 * browse query reads as its paging and sort fields; each kind's contract,
 * filters included, is assignable to it.
 */
export type CreationContract = ReturnType<
	typeof defineCreationContract<
		CreationKind,
		z.ZodRawShape,
		z.ZodRawShape,
		Record<never, never>
	>
>;

/**
 * A contract seen from code that is generic in it. Reading `contract.detail`
 * off a type parameter gives the base contract's schema, which loses the
 * kind; through this mapped type it stays `Contract["detail"]`, so parsing
 * with it yields that kind's own types.
 */
export type ContractSchemas<Contract extends CreationContract> = {
	readonly [Key in keyof Contract]: Contract[Key];
};

/** Request and response types of one contract, for callers that need them by name. */
export interface CreationTypes<Contract extends CreationContract> {
	BrowseQuery: z.input<Contract["browseQuery"]>;
	CreateInput: z.input<Contract["createInput"]>;
	Detail: z.infer<Contract["detail"]>;
	ForkInput: z.input<Contract["forkInput"]>;
	ListQuery: z.input<Contract["listQuery"]>;
	Page: z.infer<Contract["page"]>;
	Payload: z.infer<Contract["payload"]>;
	Summary: z.infer<Contract["summary"]>;
	UpdateInput: z.input<Contract["updateInput"]>;
}
