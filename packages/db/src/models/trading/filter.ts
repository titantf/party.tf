// Trading queries filter on dotted paths into sub-documents
// ("haves.spec.defindex"), which Mongoose's typed filter keys do not cover.
// They are built as plain objects and meet Mongoose's types here, once.

import type { QueryFilter } from "mongoose";

export type FieldFilter = Record<string, unknown>;

export function asFilter<T>(filter: FieldFilter): QueryFilter<T> {
	return filter as QueryFilter<T>;
}
