// A small in-memory cache. Entries expire ttlMs after they are stored, the
// least recently used go first once there are more than maxEntries, and
// concurrent loads of one key share a single call. Failed loads are not kept.

export interface TtlCacheOptions {
	maxEntries: number;
	/** Milliseconds since the epoch; Date.now by default. */
	now?: () => number;
	ttlMs: number;
}

export interface TtlCache<Value> {
	get: (key: string) => Value | undefined;
	/**
	 * The cached value, or loader's, which is then cached. `fresh` skips the
	 * cached value (a load already running for the key is still shared).
	 */
	load: (
		key: string,
		loader: () => Promise<Value>,
		options?: { fresh?: boolean }
	) => Promise<Value>;
	readonly size: number;
}

export function createTtlCache<Value>({
	maxEntries,
	now = Date.now,
	ttlMs,
}: TtlCacheOptions): TtlCache<Value> {
	const entries = new Map<string, { expiresAt: number; value: Value }>();
	const pending = new Map<string, Promise<Value>>();

	function get(key: string): Value | undefined {
		const entry = entries.get(key);
		if (!entry) {
			return;
		}
		entries.delete(key);
		if (entry.expiresAt <= now()) {
			return;
		}
		// Map keeps insertion order: re-adding makes it the most recently used.
		entries.set(key, entry);
		return entry.value;
	}

	function set(key: string, value: Value): void {
		entries.delete(key);
		entries.set(key, { expiresAt: now() + ttlMs, value });
		for (const oldest of entries.keys()) {
			if (entries.size <= maxEntries) {
				break;
			}
			entries.delete(oldest);
		}
	}

	function load(
		key: string,
		loader: () => Promise<Value>,
		{ fresh = false }: { fresh?: boolean } = {}
	): Promise<Value> {
		const cached = fresh ? undefined : get(key);
		if (cached !== undefined) {
			return Promise.resolve(cached);
		}
		const running = pending.get(key);
		if (running) {
			return running;
		}
		const loading = loader()
			.then((value) => {
				set(key, value);
				return value;
			})
			.finally(() => pending.delete(key));
		pending.set(key, loading);
		return loading;
	}

	return {
		get,
		load,
		get size() {
			return entries.size;
		},
	};
}
