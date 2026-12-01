// A user's saved list for one creation kind, and the saveCount it keeps on each
// creation. A save row exists only while its user can read the creation: rows
// of other users are dropped when the owner makes it private, and all rows go
// with the creation when it is deleted.

import {
	type CreationKind,
	MAX_SAVES_PER_KIND,
	type PageQuery,
	type SaveState,
} from "@party.tf/api-client/contracts/common";
import { isDuplicateKeyError } from "@party.tf/db/errors";
import {
	Creation,
	type CreationRecord,
	CreationSave,
} from "@party.tf/db/models/creation.model";

import { ApiProblem } from "../http/errors";
import { pageWindow, toPage } from "./queries";

type CreationId = CreationRecord["_id"];

async function stateOf(creationId: CreationId, saved: boolean) {
	const fresh = await Creation.findById(creationId, { saveCount: 1 }).lean();
	const state: SaveState = { saveCount: fresh?.saveCount ?? 0, saved };
	return state;
}

export function createSaveStore(kind: CreationKind) {
	return {
		/** The creation was deleted. */
		async dropAll(creationId: CreationId): Promise<void> {
			await CreationSave.deleteMany({ creationId });
		},

		/** The creation went private: only its owner may still have it saved. */
		async dropOthers(record: CreationRecord): Promise<void> {
			await CreationSave.deleteMany({
				creationId: record._id,
				userId: { $ne: record.ownerId },
			});
			const remaining = await CreationSave.countDocuments({
				creationId: record._id,
			});
			await Creation.updateOne(
				{ _id: record._id },
				{ $set: { saveCount: remaining } }
			);
		},
		async isSaved(creationId: CreationId, userId: string): Promise<boolean> {
			return (await CreationSave.exists({ creationId, userId })) !== null;
		},

		/** One page of the user's saved creation ids, last saved first. */
		async page(userId: string, query: PageQuery) {
			const window = pageWindow(query);
			const rows = await CreationSave.find({ kind, userId }, { creationId: 1 })
				.sort("-createdAt -_id")
				.skip(window.skip)
				.limit(window.fetch)
				.lean();
			const page = toPage(rows, query);
			return { ...page, items: page.items.map((row) => row.creationId) };
		},

		/** Adds the creation to the user's saved list. Saving twice is a no-op. */
		async save(record: CreationRecord, userId: string): Promise<SaveState> {
			const filter = { creationId: record._id, userId };
			if (await CreationSave.exists(filter)) {
				return stateOf(record._id, true);
			}
			const saved = await CreationSave.countDocuments({ kind, userId });
			if (saved >= MAX_SAVES_PER_KIND) {
				throw new ApiProblem(
					`You can save at most ${MAX_SAVES_PER_KIND} of these; unsave one first`,
					{ code: "quota_exceeded" }
				);
			}
			try {
				await CreationSave.create({ ...filter, kind });
				await Creation.updateOne(
					{ _id: record._id },
					{ $inc: { saveCount: 1 } }
				);
			} catch (error) {
				// A parallel request saved it first; the count was raised there.
				if (!isDuplicateKeyError(error)) {
					throw error;
				}
			}
			return stateOf(record._id, true);
		},

		/** Removes the creation from the user's saved list. Unsaving twice is a no-op. */
		async unsave(record: CreationRecord, userId: string): Promise<SaveState> {
			const { deletedCount } = await CreationSave.deleteOne({
				creationId: record._id,
				userId,
			});
			if (deletedCount > 0) {
				await Creation.updateOne(
					{ _id: record._id, saveCount: { $gt: 0 } },
					{ $inc: { saveCount: -1 } }
				);
			}
			return stateOf(record._id, false);
		},
	};
}
