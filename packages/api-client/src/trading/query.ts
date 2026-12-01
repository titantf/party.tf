// Pagination shapes shared by every list endpoint, and the helper that turns
// an object schema into one that reads URL search parameters.

import { z } from "zod";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;
/** Deep pages cost a long skip; nobody browses past this. */
export const MAX_PAGE = 500;

export const pageQuerySchema = z.strictObject({
	page: z.number().int().min(1).max(MAX_PAGE).optional(),
	pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE).optional(),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

/** A page query with its defaults filled in, and the documents it skips. */
export function pageWindow(query: PageQuery): {
	page: number;
	pageSize: number;
	skip: number;
} {
	const page = query.page ?? 1;
	const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
	return { page, pageSize, skip: (page - 1) * pageSize };
}

export interface Page<T> {
	items: T[];
	page: number;
	pageSize: number;
	total: number;
}

export function pageSchema<T extends z.ZodType>(item: T) {
	return z.object({
		items: z.array(item),
		page: z.number().int(),
		pageSize: z.number().int(),
		total: z.number().int(),
	});
}

type Shape = Record<string, z.ZodType>;

const INTEGER_TEXT = /^-?\d+$/;

/** The base type of a field, under any optional or default wrappers. */
function baseType(schema: z.ZodType): string {
	let current: z.ZodType = schema;
	while (current instanceof z.ZodOptional || current instanceof z.ZodDefault) {
		current = current.unwrap() as z.ZodType;
	}
	return current.def.type;
}

/** URL search parameters are text; give number and boolean fields real values. */
function fromSearchParam(type: string) {
	return (value: unknown): unknown => {
		if (typeof value !== "string") {
			return value;
		}
		const numeric = type === "number" || type === "literal";
		if (numeric && INTEGER_TEXT.test(value)) {
			return Number(value);
		}
		if (type === "boolean" && (value === "true" || value === "false")) {
			return value === "true";
		}
		return value;
	};
}

/**
 * Wraps each field of an object schema so it accepts the text values of URL
 * search parameters ("5", "true"). The field rules stay those of the original
 * schema, so a query and a JSON body share one definition.
 */
export function searchParamsSchema<T extends Shape>(shape: T) {
	const wrapped: Record<string, z.ZodType> = {};
	for (const [key, field] of Object.entries(shape)) {
		wrapped[key] = z.preprocess(fromSearchParam(baseType(field)), field);
	}
	return z.strictObject(wrapped) as unknown as z.ZodObject<T>;
}
