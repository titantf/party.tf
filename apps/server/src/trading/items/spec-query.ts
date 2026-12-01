// MongoDB filters for the item matching rule of specSatisfies
// (@party.tf/api-client/trading match.ts): a candidate satisfies a requirement
// when every attribute the requirement sets has the same value on the
// candidate. test/trading/spec-query.test.ts checks the two agree.

import {
	type ItemFilter,
	itemFilterSchema,
	SPEC_ATTRIBUTES,
} from "@party.tf/api-client/trading/item-spec";
import type { FieldFilter } from "@party.tf/db/models/trading/filter";

const ITEM_FILTER_KEYS = Object.keys(
	itemFilterSchema.shape
) as (keyof ItemFilter)[];

/** The item filter fields of a browse query, without paging and the like. */
export function pickItemFilter(query: ItemFilter): ItemFilter {
	const filter: Record<string, unknown> = {};
	for (const key of ITEM_FILTER_KEYS) {
		if (query[key] !== undefined) {
			filter[key] = query[key];
		}
	}
	return filter as ItemFilter;
}

function path(prefix: string, field: string): string {
	return prefix ? `${prefix}.${field}` : field;
}

/**
 * Stored items (at `prefix`, a described item) that satisfy `filter` as a
 * requirement: listing haves, sell orders.
 */
export function satisfiesFilter(
	prefix: string,
	filter: ItemFilter
): FieldFilter {
	const query: FieldFilter = {};
	for (const field of ["defindex", ...SPEC_ATTRIBUTES] as const) {
		const value = filter[field];
		if (value !== undefined) {
			query[path(prefix, `spec.${field}`)] = value;
		}
	}
	if (filter.class) {
		query[path(prefix, "classes")] = filter.class;
	}
	return query;
}

/**
 * How to treat attributes the candidate leaves out. "absent": the candidate is
 * a concrete item that lacks them, so requirements fixing them do not match.
 * "any": the candidate is a search filter that does not care.
 */
export type UnsetAttributes = "absent" | "any";

/**
 * Stored requirements (at `prefix`, a described item) that `candidate` would
 * satisfy: listing wants, buy orders.
 */
export function acceptsFilter(
	prefix: string,
	candidate: ItemFilter,
	unset: UnsetAttributes
): FieldFilter {
	const query: FieldFilter = {};
	if (candidate.defindex !== undefined) {
		query[path(prefix, "spec.defindex")] = candidate.defindex;
	}
	for (const field of SPEC_ATTRIBUTES) {
		const value = candidate[field];
		const key = path(prefix, `spec.${field}`);
		if (value !== undefined) {
			// The requirement leaves the attribute open or asks for this value.
			query[key] = { $in: [null, value] };
		} else if (unset === "absent") {
			query[key] = null;
		}
	}
	if (candidate.class) {
		query[path(prefix, "classes")] = candidate.class;
	}
	return query;
}
