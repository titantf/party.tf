// User creations of every kind (loadouts, HUDs, SFM scenes) in one collection.
// The payload shape is owned by the zod contracts in @party.tf/api-client and
// is validated before it reaches the database, so it is stored as a plain
// document here instead of being restated as a Mongoose schema.

import {
	CREATION_KINDS,
	VISIBILITIES,
} from "@party.tf/api-client/contracts/common";
import mongoose from "mongoose";

const { Schema, model } = mongoose;
const { Mixed, ObjectId } = Schema.Types;

const creationSchema = new Schema(
	{
		forkedFrom: { default: null, type: ObjectId },
		kind: { enum: CREATION_KINDS, required: true, type: String },
		name: { required: true, type: String },
		ownerId: { ref: "User", required: true, type: ObjectId },
		payload: { required: true, type: Mixed },
		saveCount: { default: 0, min: 0, required: true, type: Number },
		slug: { required: true, type: String, unique: true },
		visibility: { enum: VISIBILITIES, required: true, type: String },
	},
	{ collection: "creations", minimize: false, timestamps: true }
);
// Index keys are ordered: equality fields first, then the sort. They are built
// from entry lists because the formatter sorts object literal keys.
const ordered = (...keys: [string, 1 | -1][]) => Object.fromEntries(keys);

// List mine, newest edit first.
creationSchema.index(ordered(["kind", 1], ["ownerId", 1], ["updatedAt", -1]));
// Browse by date and by save count, with and without the class filter.
creationSchema.index(
	ordered(["kind", 1], ["visibility", 1], ["createdAt", -1])
);
creationSchema.index(
	ordered(["kind", 1], ["visibility", 1], ["saveCount", -1], ["createdAt", -1])
);
creationSchema.index(
	ordered(
		["kind", 1],
		["visibility", 1],
		["payload.class", 1],
		["createdAt", -1]
	)
);
// Browse saved HUDs by tag (a multikey index over the tag list).
creationSchema.index(
	ordered(
		["kind", 1],
		["visibility", 1],
		["payload.tags", 1],
		["createdAt", -1]
	)
);
creationSchema.index({ forkedFrom: 1 });

const creationSaveSchema = new Schema(
	{
		creationId: { ref: "Creation", required: true, type: ObjectId },
		kind: { enum: CREATION_KINDS, required: true, type: String },
		userId: { ref: "User", required: true, type: ObjectId },
	},
	{
		collection: "creation_saves",
		timestamps: { createdAt: true, updatedAt: false },
	}
);
creationSaveSchema.index(ordered(["creationId", 1], ["userId", 1]), {
	unique: true,
});
// The saved list, last saved first.
creationSaveSchema.index(
	ordered(["userId", 1], ["kind", 1], ["createdAt", -1])
);

const Creation = model("Creation", creationSchema);
const CreationSave = model("CreationSave", creationSaveSchema);

export type CreationRecord = mongoose.InferSchemaType<typeof creationSchema> & {
	_id: mongoose.Types.ObjectId;
};

export { Creation, CreationSave };
