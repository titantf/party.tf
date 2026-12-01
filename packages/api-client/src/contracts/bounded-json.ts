// Size bounds for builder documents (HUD layouts, SFM scenes). Each builder
// owns the inner shape of its document; whatever that shape is, the size is
// capped here: total encoded bytes, nesting depth, key length and array length.

import { z } from "zod";

export interface JsonBounds {
	/** Longest array anywhere in the document. */
	maxArrayLength: number;
	/** UTF-8 bytes of the document as JSON. */
	maxBytes: number;
	/** Deepest nesting of objects and arrays, the top object counts as 1. */
	maxDepth: number;
	/** Longest object key anywhere in the document. */
	maxKeyLength: number;
}

const encoder = new TextEncoder();

export function jsonByteLength(value: unknown): number {
	return encoder.encode(JSON.stringify(value)).length;
}

/** Returns the first bound the value breaks, or null when it fits. */
export function findBoundViolation(
	value: unknown,
	bounds: JsonBounds
): string | null {
	const stack: { depth: number; node: unknown }[] = [{ depth: 1, node: value }];
	while (stack.length > 0) {
		const entry = stack.pop();
		if (!entry || typeof entry.node !== "object" || entry.node === null) {
			continue;
		}
		if (entry.depth > bounds.maxDepth) {
			return `Nested deeper than ${bounds.maxDepth} levels`;
		}
		const children = Array.isArray(entry.node)
			? entry.node
			: Object.values(entry.node);
		if (Array.isArray(entry.node)) {
			if (entry.node.length > bounds.maxArrayLength) {
				return `An array is longer than ${bounds.maxArrayLength} entries`;
			}
		} else if (
			Object.keys(entry.node).some((key) => key.length > bounds.maxKeyLength)
		) {
			return `A key is longer than ${bounds.maxKeyLength} characters`;
		}
		for (const child of children) {
			stack.push({ depth: entry.depth + 1, node: child });
		}
	}
	if (jsonByteLength(value) > bounds.maxBytes) {
		return `Larger than ${bounds.maxBytes} bytes`;
	}
	return null;
}

/** Any JSON object: the inner schema of a builder document whose builder has not published its own. */
export function looseJsonObject() {
	return z.record(z.string(), z.json());
}

/**
 * A builder document. The bounds are checked first, without recursion, so a
 * hostile document that nests thousands of levels deep is refused before the
 * inner schema walks it. The inner schema is the builder's own document
 * schema, or looseJsonObject() while the builder has none.
 */
export function boundedJsonDocument<Inner extends z.ZodType>(
	bounds: JsonBounds,
	inner: Inner
) {
	return z
		.unknown()
		.superRefine((value, ctx) => {
			const violation = findBoundViolation(value, bounds);
			if (violation) {
				ctx.addIssue({ code: "custom", message: violation });
			}
		})
		.pipe(inner);
}
