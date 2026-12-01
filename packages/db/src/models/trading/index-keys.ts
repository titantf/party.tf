/**
 * Compound index keys in the order given. The order of an index's keys
 * decides which queries it serves (equality fields first, then the sort), and
 * the formatter sorts the keys of object literals, so indexes are declared as
 * lists.
 */
export function indexKeys(
	...fields: [path: string, direction: 1 | -1][]
): Record<string, 1 | -1> {
	return Object.fromEntries(fields);
}
