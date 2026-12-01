// The real MongoDB the trading route tests run against (port 27992, data in
// E:\party-tf\mongo-test-trading). The test runner script starts mongod; a
// test file calls setUpTradingDatabase() once at its top level to connect for
// its run and start every test with empty trading collections and no test user.

import { afterAll, afterEach, beforeAll, beforeEach } from "bun:test";
import { closeDb, createDb, type Database } from "@party.tf/db";
import { User } from "@party.tf/db/models/auth.model";
import { Classified } from "@party.tf/db/models/trading/classified.model";
import { InventorySnapshot } from "@party.tf/db/models/trading/inventory.model";
import { Listing } from "@party.tf/db/models/trading/listing.model";
import { Post } from "@party.tf/db/models/trading/post.model";
import { Report } from "@party.tf/db/models/trading/report.model";

import { clearTestUser } from "../../../src/security/guards";
import { setTestModerators } from "../../../src/security/moderator";

const PORT = Number(process.env.MONGO_TEST_PORT ?? 27_992);
const DATABASE_URL = `mongodb://127.0.0.1:${PORT}/party-tf-trading-test-${process.pid}`;
const CONNECT_TIMEOUT_MS = 20_000;

async function connect(): Promise<Database> {
	const reachable = await Bun.connect({
		hostname: "127.0.0.1",
		port: PORT,
		socket: { data: () => undefined },
	}).then(
		(socket) => {
			socket.end();
			return true;
		},
		() => false
	);
	if (!reachable) {
		throw new Error(
			`No MongoDB on port ${PORT}; run the tests through the runner script, which starts mongod`
		);
	}
	return createDb({ DATABASE_URL });
}

export function setUpTradingDatabase(): void {
	let database: Database | undefined;

	beforeAll(async () => {
		database = await connect();
		// Unique and TTL indexes must exist before the tests rely on them.
		// createIndexes, not init: init runs once per process, and every test
		// file starts from a dropped database.
		await Promise.all(
			[User, Post, Listing, Classified, Report, InventorySnapshot].map(
				(model) => model.createIndexes()
			)
		);
	}, CONNECT_TIMEOUT_MS);

	beforeEach(async () => {
		await Promise.all([
			User.deleteMany({}),
			Post.deleteMany({}),
			Report.deleteMany({}),
			InventorySnapshot.deleteMany({}),
		]);
	});

	afterEach(() => {
		clearTestUser();
		setTestModerators(null);
	});

	afterAll(async () => {
		await database?.dropDatabase();
		await closeDb();
	});
}
