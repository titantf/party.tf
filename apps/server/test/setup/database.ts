// Test preload: a real MongoDB for the route tests. Reuses a mongod already
// listening on the test port, otherwise starts the local one on its own data
// folder, and stops it again when the run ends. Each run gets a fresh
// database that is dropped at the end; every test starts with empty
// collections and no test user.

import { afterAll, afterEach, beforeAll, beforeEach } from "bun:test";
import { mkdir } from "node:fs/promises";
import { closeDb, createDb, type Database } from "@party.tf/db";
import { User } from "@party.tf/db/models/auth.model";
import { Creation, CreationSave } from "@party.tf/db/models/creation.model";
import { type Subprocess, spawn } from "bun";

import { clearTestUser } from "../../src/security/guards";

const PORT = Number(process.env.MONGO_TEST_PORT ?? 27_991);
const DATA_DIR =
	process.env.MONGO_TEST_DBPATH ?? "E:/party-tf/mongo-test-loadouts";
const MONGOD =
	process.env.MONGOD_BIN ??
	"C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe";
const STARTUP_TIMEOUT_MS = 30_000;
const DATABASE_URL = `mongodb://127.0.0.1:${PORT}/party-tf-test-${process.pid}`;

let mongod: Subprocess | undefined;
let database: Database | undefined;

async function tryConnect(): Promise<Database | undefined> {
	try {
		return await createDb({ DATABASE_URL }, { serverSelectionTimeoutMS: 1000 });
	} catch {
		// Nothing answers on the port yet; the caller starts or waits for mongod.
	}
}

/** Retries the connection until the started mongod answers, exits or runs out of time. */
async function waitForStarted(
	started: Subprocess,
	deadline: number
): Promise<Database> {
	if (started.exitCode !== null) {
		throw new Error(`mongod exited with code ${started.exitCode}`);
	}
	if (Date.now() >= deadline) {
		throw new Error(
			`mongod did not answer on port ${PORT} within ${STARTUP_TIMEOUT_MS} ms`
		);
	}
	return (await tryConnect()) ?? waitForStarted(started, deadline);
}

async function connectOrStart(): Promise<Database> {
	const running = await tryConnect();
	if (running) {
		return running;
	}
	await mkdir(DATA_DIR, { recursive: true });
	const started = spawn(
		[
			MONGOD,
			"--port",
			String(PORT),
			"--dbpath",
			DATA_DIR,
			"--bind_ip",
			"127.0.0.1",
		],
		{ stderr: "inherit", stdout: "ignore" }
	);
	mongod = started;
	return waitForStarted(started, Date.now() + STARTUP_TIMEOUT_MS);
}

beforeAll(async () => {
	database = await connectOrStart();
	// Unique indexes (slug, one save per user) must exist before the tests rely on them.
	await Promise.all([User.init(), Creation.init(), CreationSave.init()]);
}, STARTUP_TIMEOUT_MS + 10_000);

beforeEach(async () => {
	await Promise.all([
		User.deleteMany({}),
		Creation.deleteMany({}),
		CreationSave.deleteMany({}),
	]);
});

afterEach(() => {
	clearTestUser();
});

afterAll(async () => {
	await database?.dropDatabase();
	await closeDb();
	if (mongod) {
		mongod.kill();
		await mongod.exited;
	}
});
