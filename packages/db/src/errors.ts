// MongoDB server errors the services react to by code.

const DUPLICATE_KEY = 11_000;

/** True when a write broke a unique index. */
export function isDuplicateKeyError(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		error.code === DUPLICATE_KEY
	);
}
