// Shapes every creation kind shares: ids, names, visibility, paging and errors.
// The server, the database model and the client all import these, so a shape
// is written once.

import { z } from "zod";

export const TF_CLASSES = [
	"scout",
	"soldier",
	"pyro",
	"demoman",
	"heavy",
	"engineer",
	"medic",
	"sniper",
	"spy",
] as const;
export const tfClassSchema = z.enum(TF_CLASSES);
export type TfClass = z.infer<typeof tfClassSchema>;

/** public: listed and readable by anyone. unlisted: readable by slug only. private: owner only. */
export const VISIBILITIES = ["public", "unlisted", "private"] as const;
export const visibilitySchema = z.enum(VISIBILITIES);
export type Visibility = z.infer<typeof visibilitySchema>;

export const CREATION_KINDS = ["loadout", "hud", "scene"] as const;
export const creationKindSchema = z.enum(CREATION_KINDS);
export type CreationKind = z.infer<typeof creationKindSchema>;

export const SLUG_ALPHABET =
	"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const SLUG_LENGTH = 10;
export const slugSchema = z
	.string()
	.regex(new RegExp(`^[0-9A-Za-z]{${SLUG_LENGTH}}$`), "Not a share slug");

export const objectIdSchema = z
	.string()
	.regex(/^[0-9a-f]{24}$/, "Not an object id");

/** True for C0 and C1 control characters (Unicode category Cc), line breaks included. */
export function hasControlCharacter(value: string): boolean {
	for (const character of value) {
		const code = character.codePointAt(0) ?? 0;
		if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
			return true;
		}
	}
	return false;
}

/** Trimmed, non-empty, one line of text with no control characters. */
function singleLineText(maxLength: number) {
	return z
		.string()
		.trim()
		.min(1)
		.max(maxLength)
		.refine((value) => !hasControlCharacter(value), {
			message: "Control characters are not allowed",
		});
}

export const NAME_MAX_LENGTH = 80;
export const LABEL_MAX_LENGTH = 32;

/** A user-facing title. */
export const creationNameSchema = singleLineText(NAME_MAX_LENGTH);

/** A short label such as a tag, a map set or a look. */
export const shortLabelSchema = singleLineText(LABEL_MAX_LENGTH);

export const MAX_PAGE = 100;
export const MAX_PAGE_SIZE = 48;
export const DEFAULT_PAGE_SIZE = 24;

/** Query string paging. Offsets are bounded so a deep page cannot scan the whole collection. */
export const pageQuerySchema = z.object({
	limit: z.coerce
		.number()
		.int()
		.min(1)
		.max(MAX_PAGE_SIZE)
		.default(DEFAULT_PAGE_SIZE),
	page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

export function pageOf<Item extends z.ZodType>(item: Item) {
	return z.object({
		hasMore: z.boolean(),
		items: z.array(item),
		limit: z.number().int(),
		page: z.number().int(),
	});
}

export const BROWSE_SORTS = ["new", "saves"] as const;
export const browseSortSchema = z.enum(BROWSE_SORTS);
export type BrowseSort = z.infer<typeof browseSortSchema>;

export const ERROR_CODES = [
	"validation",
	"unauthorized",
	"forbidden",
	"not_found",
	"conflict",
	"quota_exceeded",
	"payload_too_large",
	"internal",
] as const;
export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const issueSchema = z.object({
	message: z.string(),
	path: z.string(),
});
export type Issue = z.infer<typeof issueSchema>;

export const apiErrorBodySchema = z.object({
	error: z.object({
		code: errorCodeSchema,
		issues: z.array(issueSchema).optional(),
		message: z.string(),
	}),
});
export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;

/** Most documents of one kind a user can keep in their saved list. */
export const MAX_SAVES_PER_KIND = 1000;

export const saveStateSchema = z.object({
	saveCount: z.number().int().min(0),
	saved: z.boolean(),
});
export type SaveState = z.infer<typeof saveStateSchema>;
