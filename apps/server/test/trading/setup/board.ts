// The board every route test starts from: database hooks, then before each
// test a fresh trading app and the stored traders the file names.

import { beforeEach } from "bun:test";

import {
	createTradingTestApp,
	newTrader,
	type TestApp,
	type TestTrader,
} from "./app";
import { setUpTradingDatabase } from "./database";

export type TradingBoard<K extends string> = { t: TestApp } & Record<
	K,
	TestTrader
>;

/**
 * Registers the hooks of a route test file. Before each test the returned
 * board holds a new app (`t`) and one trader per entry of `traders`
 * (variable name to display name); `seed` then fills backpacks or posts what
 * every test of the file needs.
 */
export function setUpTradingBoard<K extends string>(
	traders: Record<K, string>,
	seed?: (board: TradingBoard<K>) => Promise<void> | void
): TradingBoard<K> {
	setUpTradingDatabase();
	const board = {} as TradingBoard<K>;
	beforeEach(async () => {
		board.t = await createTradingTestApp();
		const entries = Object.entries(traders) as [K, string][];
		const stored = await Promise.all(
			entries.map(async ([key, name]) => [key, await newTrader(name)] as const)
		);
		Object.assign(board, Object.fromEntries(stored));
		await seed?.(board);
	});
	return board;
}
