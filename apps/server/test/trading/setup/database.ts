// The trading board per test file. The database itself (mongod, connection,
// indexes, per-test cleanup) is the test preload's, test/setup/database.ts.
// A board's listings and classifieds live for a whole file, so its tests can
// share one seeded board; each file starts with an empty board.

import { beforeAll } from "bun:test";
import { Classified } from "@party.tf/db/models/trading/classified.model";
import { Listing } from "@party.tf/db/models/trading/listing.model";

export function setUpTradingDatabase(): void {
	beforeAll(async () => {
		await Promise.all([Listing.deleteMany({}), Classified.deleteMany({})]);
	});
}
