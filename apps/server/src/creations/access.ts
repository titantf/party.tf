// Who may read and who may change one creation. Both rules go through the
// security guard assertOwner; this file only decides when to ask it and how a
// refusal is answered. A refusal on a private document is a 404, the same
// answer as a missing slug, so nobody learns that a private document exists.

import type { Visibility } from "@party.tf/api-client/contracts/common";
import { HTTPException } from "hono/http-exception";

import { ApiProblem, notFound } from "../http/errors";
import { assertOwner, type OwnedDocument } from "../security/guards";

interface GuardedDocument extends OwnedDocument {
	visibility: Visibility;
}

function isOwnerRefusal(error: unknown): boolean {
	return error instanceof HTTPException && error.status === 403;
}

/** Public and unlisted documents are readable by anyone with the slug; private ones only by the owner. */
export function requireReadAccess(
	doc: GuardedDocument,
	viewerId: string | undefined
): void {
	if (doc.visibility !== "private") {
		return;
	}
	if (viewerId === undefined) {
		throw notFound("Creation");
	}
	try {
		// SECURITY PASS: owner check for reading a private document.
		assertOwner(doc, viewerId);
	} catch (error) {
		throw isOwnerRefusal(error) ? notFound("Creation") : error;
	}
}

/** Only the owner may change or delete a document. Non-owners get 403, or 404 when it is private. */
export function requireOwnerAccess(doc: GuardedDocument, userId: string): void {
	try {
		// SECURITY PASS: owner check before any write.
		assertOwner(doc, userId);
	} catch (error) {
		if (!isOwnerRefusal(error)) {
			throw error;
		}
		throw doc.visibility === "private"
			? notFound("Creation")
			: new ApiProblem("Only the owner can change this", {
					cause: error,
					code: "forbidden",
				});
	}
}
