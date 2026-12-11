import mongoose from "mongoose";

import type { DatabaseConfig } from "./config";

export async function createDb(
	env: DatabaseConfig,
	options?: mongoose.ConnectOptions
) {
	await mongoose.connect(env.DATABASE_URL, options);
	return mongoose.connection.getClient().db();
}

export type Database = Awaited<ReturnType<typeof createDb>>;

export async function closeDb(): Promise<void> {
	await mongoose.disconnect();
}
