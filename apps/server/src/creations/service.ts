// The one service behind every creation kind: lists, reads, writes, saves and
// forks. Identity arrives already checked by the routes (security guards);
// this module never takes an owner id from the request body.

import type { Issue, PageQuery } from "@party.tf/api-client/contracts/common";
import type { CreationContract } from "@party.tf/api-client/contracts/creation";
import { isDuplicateKeyError } from "@party.tf/db/errors";
import {
	Creation,
	type CreationRecord,
} from "@party.tf/db/models/creation.model";
import { z } from "zod";

import { ApiProblem, notFound } from "../http/errors";
import { requireOwnerAccess, requireReadAccess } from "./access";
import type { CreationKindConfig } from "./kind";
import {
	type PresentedDetail,
	presentCreation,
	presentCreations,
} from "./present";
import {
	BROWSE_SORT,
	browseFilter,
	listProjection,
	MINE_SORT,
	pageWindow,
	toPage,
} from "./queries";
import { createSaveStore } from "./saves";
import { newSlug } from "./slug";

const SLUG_ATTEMPTS = 3;

interface NewCreation {
	forkedFrom: CreationRecord["_id"] | null;
	name: string;
	ownerId: string;
	payload: unknown;
	visibility: CreationRecord["visibility"];
}

export function createCreationService<Contract extends CreationContract>(
	kind: CreationKindConfig<Contract>
) {
	const { contract } = kind;
	const projection = listProjection(contract);
	const saves = createSaveStore(contract.kind);

	// Responses are typed as presented, payload unknown: the payload was
	// checked against the contract when it was written, and the typed client
	// parses every response against the contract again.
	async function detail(
		record: CreationRecord,
		viewerId: string | undefined
	): Promise<PresentedDetail> {
		const [presented, savedByMe] = await Promise.all([
			presentCreation(record),
			viewerId ? saves.isSaved(record._id, viewerId) : false,
		]);
		return { ...presented, savedByMe };
	}

	async function findBySlug(slug: string): Promise<CreationRecord> {
		const record = await Creation.findOne({ kind: contract.kind, slug }).lean();
		if (!record) {
			throw notFound("Creation");
		}
		return record;
	}

	/**
	 * Runs the kind's own checks on a payload the request schema accepted. The
	 * payload is read again through the payload schema so the check receives
	 * the kind's own type; only kinds with a check (loadouts, 16 KiB) pay it.
	 */
	async function checkPayload(payload: unknown): Promise<void> {
		if (!kind.check) {
			return;
		}
		const issues: Issue[] = await kind.check(
			z.parse(contract.payload, payload)
		);
		if (issues.length > 0) {
			throw new ApiProblem("Invalid request body", {
				code: "validation",
				issues: issues.map((issue) => ({
					...issue,
					path: `payload.${issue.path}`,
				})),
			});
		}
	}

	async function checkQuota(ownerId: string): Promise<void> {
		const owned = await Creation.countDocuments({
			kind: contract.kind,
			ownerId,
		});
		if (owned >= contract.limits.maxPerOwner) {
			throw new ApiProblem(
				`You can keep at most ${contract.limits.maxPerOwner} of these; delete one first`,
				{ code: "quota_exceeded" }
			);
		}
	}

	/** Inserts with a fresh slug, drawing again in the rare case it is taken. */
	async function insert(
		fields: NewCreation,
		attempt = 1
	): Promise<CreationRecord> {
		try {
			const created = await Creation.create({
				...fields,
				kind: contract.kind,
				slug: newSlug(),
			});
			return created.toObject();
		} catch (error) {
			if (isDuplicateKeyError(error) && attempt < SLUG_ATTEMPTS) {
				return insert(fields, attempt + 1);
			}
			throw error;
		}
	}

	async function listPage(
		filter: Record<string, unknown>,
		sort: string,
		query: PageQuery
	) {
		const window = pageWindow(query);
		const rows = await Creation.find(
			{ ...filter, kind: contract.kind },
			projection
		)
			.sort(sort)
			.skip(window.skip)
			.limit(window.fetch)
			.lean();
		return toPage(await presentCreations(rows), query);
	}

	return {
		/** Public creations, with the kind's filters, newest or most saved first. */
		browse: (query: z.output<Contract["browseQuery"]>) =>
			listPage(
				{ ...browseFilter(kind.filterPaths, query), visibility: "public" },
				BROWSE_SORT[query.sort],
				query
			),

		async create(
			ownerId: string,
			input: z.output<Contract["createInput"]>
		): Promise<PresentedDetail> {
			await checkPayload(input.payload);
			await checkQuota(ownerId);
			const record = await insert({
				forkedFrom: null,
				name: input.name,
				ownerId,
				payload: input.payload,
				visibility: input.visibility,
			});
			return detail(record, ownerId);
		},

		detail,

		/** Copies a readable creation into the user's own creations. */
		async fork(
			source: CreationRecord,
			ownerId: string,
			input: z.output<Contract["forkInput"]>
		): Promise<PresentedDetail> {
			await checkQuota(ownerId);
			const record = await insert({
				forkedFrom: source._id,
				name: input.name ?? source.name,
				ownerId,
				payload: source.payload,
				visibility: input.visibility,
			});
			return detail(record, ownerId);
		},

		/** The user's own creations, every visibility, last edited first. */
		listMine: (ownerId: string, query: z.output<Contract["listQuery"]>) =>
			listPage({ ownerId }, MINE_SORT, query),

		/** The user's saved list, last saved first. */
		async listSaved(userId: string, query: z.output<Contract["listQuery"]>) {
			const page = await saves.page(userId, query);
			// Save rows only exist for readable creations (see saves.ts); the
			// visibility condition stays as a second line of defence.
			const records = await Creation.find(
				{
					_id: { $in: page.items },
					$or: [{ visibility: { $ne: "private" } }, { ownerId: userId }],
				},
				projection
			).lean();
			const byId = new Map(
				records.map((record) => [record._id.toString(), record])
			);
			const ordered = page.items.flatMap((id) => {
				const record = byId.get(id.toString());
				return record ? [record] : [];
			});
			return { ...page, items: await presentCreations(ordered) };
		},

		/** A creation the caller owns, or 403 (404 when private). */
		async loadOwned(slug: string, userId: string): Promise<CreationRecord> {
			const record = await findBySlug(slug);
			requireOwnerAccess(record, userId);
			return record;
		},

		/** A creation the caller may read, or 404. */
		async loadReadable(
			slug: string,
			viewerId: string | undefined
		): Promise<CreationRecord> {
			const record = await findBySlug(slug);
			requireReadAccess(record, viewerId);
			return record;
		},

		async remove(record: CreationRecord): Promise<void> {
			await Creation.deleteOne({ _id: record._id });
			await saves.dropAll(record._id);
		},

		save: saves.save,

		unsave: saves.unsave,

		async update(
			record: CreationRecord,
			input: z.output<Contract["updateInput"]>,
			viewerId: string
		): Promise<PresentedDetail> {
			if (input.payload !== undefined) {
				await checkPayload(input.payload);
			}
			const updated = await Creation.findOneAndUpdate(
				{ _id: record._id },
				{ $set: input },
				{ returnDocument: "after" }
			).lean();
			if (!updated) {
				throw notFound("Creation");
			}
			if (updated.visibility === "private" && record.visibility !== "private") {
				await saves.dropOthers(updated);
				return detail(
					(await Creation.findById(updated._id).lean()) ?? updated,
					viewerId
				);
			}
			return detail(updated, viewerId);
		},
	};
}

export type CreationService<Contract extends CreationContract> = ReturnType<
	typeof createCreationService<Contract>
>;
