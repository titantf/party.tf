import { describe, expect, test } from "bun:test";

import { createTtlCache } from "./ttl-cache";

function clockedCache(maxEntries = 10) {
	const clock = { now: 0 };
	const cache = createTtlCache<string>({
		maxEntries,
		now: () => clock.now,
		ttlMs: 1000,
	});
	let loads = 0;
	const loader = (value: string) => () => {
		loads += 1;
		return Promise.resolve(value);
	};
	return { cache, clock, loader, loads: () => loads };
}

describe("createTtlCache", () => {
	test("keeps a loaded value until it expires", async () => {
		const { cache, clock, loader, loads } = clockedCache();
		expect(await cache.load("a", loader("first"))).toBe("first");
		clock.now = 999;
		expect(await cache.load("a", loader("second"))).toBe("first");
		clock.now = 1000;
		expect(cache.get("a")).toBeUndefined();
		expect(await cache.load("a", loader("third"))).toBe("third");
		expect(loads()).toBe(2);
	});

	test("fresh skips the cached value and stores the new one", async () => {
		const { cache, loader } = clockedCache();
		await cache.load("a", loader("first"));
		expect(await cache.load("a", loader("second"), { fresh: true })).toBe(
			"second"
		);
		expect(cache.get("a")).toBe("second");
	});

	test("drops the least recently used past maxEntries", async () => {
		const { cache, loader } = clockedCache(2);
		await cache.load("a", loader("A"));
		await cache.load("b", loader("B"));
		cache.get("a");
		await cache.load("c", loader("C"));
		expect(cache.size).toBe(2);
		expect(cache.get("b")).toBeUndefined();
		expect(cache.get("a")).toBe("A");
		expect(cache.get("c")).toBe("C");
	});

	test("concurrent loads of one key share one call", async () => {
		const { cache } = clockedCache();
		let calls = 0;
		let release: (value: string) => void = () => undefined;
		const slow = () => {
			calls += 1;
			return new Promise<string>((resolve) => {
				release = resolve;
			});
		};
		const first = cache.load("a", slow);
		const second = cache.load("a", slow, { fresh: true });
		release("done");
		expect(await Promise.all([first, second])).toEqual(["done", "done"]);
		expect(calls).toBe(1);
	});

	test("a failed load is not kept", async () => {
		const { cache, loader } = clockedCache();
		await expect(
			cache.load("a", () => Promise.reject(new Error("Steam down")))
		).rejects.toThrow("Steam down");
		expect(cache.size).toBe(0);
		expect(await cache.load("a", loader("ok"))).toBe("ok");
	});
});
