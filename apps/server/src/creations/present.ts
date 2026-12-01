// Turns stored creations into the API's response shape: owner names from the
// user collection, and the fork source only while that source is public.

import type {
	CreationKind,
	Visibility,
} from "@party.tf/api-client/contracts/common";
import { User } from "@party.tf/db/models/auth.model";
import {
	Creation,
	type CreationRecord,
} from "@party.tf/db/models/creation.model";

/** Stored fields every response needs, besides the payload. */
export const META_FIELDS = [
	"createdAt",
	"forkedFrom",
	"kind",
	"name",
	"ownerId",
	"saveCount",
	"slug",
	"updatedAt",
	"visibility",
] as const;

export interface PresentedCreation {
	createdAt: string;
	forkedFrom: { name: string; slug: string } | null;
	id: string;
	kind: CreationKind;
	name: string;
	owner: { id: string; name: string | null };
	payload: unknown;
	saveCount: number;
	slug: string;
	updatedAt: string;
	visibility: Visibility;
}

async function ownerNames(records: readonly CreationRecord[]) {
	const ids = [...new Set(records.map((record) => record.ownerId.toString()))];
	const users = await User.find({ _id: { $in: ids } }, { name: 1 }).lean();
	const names = new Map<string, string>();
	for (const user of users) {
		// The auth schema declares _id without `required`, so its type allows null.
		if (user._id) {
			names.set(user._id.toString(), user.name);
		}
	}
	return names;
}

async function publicSources(records: readonly CreationRecord[]) {
	const ids = records.flatMap((record) =>
		record.forkedFrom ? [record.forkedFrom] : []
	);
	if (ids.length === 0) {
		return new Map<string, { name: string; slug: string }>();
	}
	const sources = await Creation.find(
		{ _id: { $in: ids }, visibility: "public" },
		{ name: 1, slug: 1 }
	).lean();
	return new Map(
		sources.map((source) => [
			source._id.toString(),
			{ name: source.name, slug: source.slug },
		])
	);
}

/** A full document as one reader sees it. */
export interface PresentedDetail extends PresentedCreation {
	savedByMe: boolean;
}

function present(
	record: CreationRecord,
	owners: ReadonlyMap<string, string>,
	sources: ReadonlyMap<string, { name: string; slug: string }>
): PresentedCreation {
	const ownerId = record.ownerId.toString();
	return {
		createdAt: record.createdAt.toISOString(),
		forkedFrom:
			(record.forkedFrom && sources.get(record.forkedFrom.toString())) ?? null,
		id: record._id.toString(),
		kind: record.kind,
		name: record.name,
		owner: { id: ownerId, name: owners.get(ownerId) ?? null },
		payload: record.payload,
		saveCount: record.saveCount,
		slug: record.slug,
		updatedAt: record.updatedAt.toISOString(),
		visibility: record.visibility,
	};
}

/** Presents many records with one owner query and one fork source query. */
export async function presentCreations(
	records: readonly CreationRecord[]
): Promise<PresentedCreation[]> {
	const [owners, sources] = await Promise.all([
		ownerNames(records),
		publicSources(records),
	]);
	return records.map((record) => present(record, owners, sources));
}

export async function presentCreation(
	record: CreationRecord
): Promise<PresentedCreation> {
	const [owners, sources] = await Promise.all([
		ownerNames([record]),
		publicSources([record]),
	]);
	return present(record, owners, sources);
}
