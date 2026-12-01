// Query building shared by every list endpoint: what to fetch for a list row,
// how browse filters and sorts map to MongoDB, and offset paging.

import type {
	BrowseSort,
	PageQuery,
} from "@party.tf/api-client/contracts/common";
import type { CreationContract } from "@party.tf/api-client/contracts/creation";

import { META_FIELDS } from "./present";

/**
 * List rows carry the meta fields and only the preview part of the payload.
 * A space separated string, the projection form Mongoose types as the full
 * record: the rows keep every meta field the presenter reads.
 */
export function listProjection(contract: CreationContract): string {
	return [
		...META_FIELDS,
		...contract.previewKeys.map((key) => `payload.${key}`),
	].join(" ");
}

/** Sort specs as strings, because key order decides the sort and object keys get reordered. */
export const BROWSE_SORT: Record<BrowseSort, string> = {
	new: "-createdAt -_id",
	saves: "-saveCount -createdAt -_id",
};
export const MINE_SORT = "-updatedAt -_id";

/** Maps the set browse filters to their document paths. */
export function browseFilter(
	filterPaths: Readonly<Record<string, string>>,
	query: Readonly<Record<string, unknown>>
): Record<string, unknown> {
	const filter: Record<string, unknown> = {};
	for (const [key, path] of Object.entries(filterPaths)) {
		const value = query[key];
		if (value !== undefined) {
			filter[path] = value;
		}
	}
	return filter;
}

/** Fetches one row more than the page so hasMore needs no count query. */
export function pageWindow({ limit, page }: PageQuery) {
	return { fetch: limit + 1, skip: (page - 1) * limit };
}

export function toPage<Item>(
	rows: readonly Item[],
	{ limit, page }: PageQuery
) {
	return {
		hasMore: rows.length > limit,
		items: rows.slice(0, limit),
		limit,
		page,
	};
}
