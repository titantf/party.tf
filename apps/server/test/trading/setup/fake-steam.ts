// TEST ONLY: a stand-in for Steam's community inventory endpoint. It answers
// the board's requests from backpacks the tests set, in Steam's own JSON
// shape and with Steam's paging (count, start_assetid, more_items), or with
// the failure a test asks for.

import type { FetchLike } from "../../../src/trading/inventory/steam-client";

export interface FakeItem {
	assetId: string;
	defindex?: number;
	/** Description lines, as in "★ Unusual Effect: Burning Flames". */
	lines?: string[];
	marketHashName?: string;
	name: string;
	/** Quality id (5 unusual, 6 unique, 11 strange); omitted: no app_data. */
	quality?: number;
	tags?: { category: string; internal_name: string }[];
	tradable?: boolean;
}

interface Failure {
	body?: string;
	headers?: Record<string, string>;
	status: number;
}

const INVENTORY_PATH = /^\/inventory\/(\d+)\/440\/2$/;

function steamDescription(item: FakeItem, classid: string) {
	return {
		appid: 440,
		classid,
		descriptions: (item.lines ?? []).map((value) => ({ value })),
		icon_url: `icon-${item.assetId}`,
		instanceid: "0",
		market_hash_name: item.marketHashName ?? item.name,
		name: item.name,
		tags: item.tags ?? [],
		tradable: item.tradable === false ? 0 : 1,
		...(item.defindex === undefined
			? {}
			: {
					app_data: {
						def_index: String(item.defindex),
						quality: String(item.quality ?? 6),
					},
				}),
	};
}

export function createFakeSteam() {
	const backpacks = new Map<string, FakeItem[]>();
	const requests: string[] = [];
	let failure: Failure | undefined;

	function page(steamId: string, url: URL): Response {
		const items = backpacks.get(steamId) ?? [];
		const count = Number(url.searchParams.get("count") ?? "2000");
		const start = url.searchParams.get("start_assetid");
		const from = start
			? items.findIndex((item) => item.assetId === start) + 1
			: 0;
		const slice = items.slice(from, from + count);
		const more = from + count < items.length;
		const classids = slice.map((_item, index) => String(1000 + from + index));
		return Response.json({
			assets: slice.map((item, index) => ({
				amount: "1",
				appid: 440,
				assetid: item.assetId,
				classid: classids[index],
				contextid: "2",
				instanceid: "0",
			})),
			descriptions: slice.map((item, index) =>
				steamDescription(item, classids[index] ?? "0")
			),
			success: 1,
			total_inventory_count: items.length,
			...(more ? { last_assetid: slice.at(-1)?.assetId, more_items: 1 } : {}),
		});
	}

	const fakeFetch: FetchLike = (input) => {
		requests.push(input);
		const url = new URL(input);
		const match = INVENTORY_PATH.exec(url.pathname);
		if (url.hostname !== "steamcommunity.com" || !match?.[1]) {
			return Promise.resolve(new Response("Not found", { status: 404 }));
		}
		if (failure) {
			return Promise.resolve(
				new Response(failure.body ?? "null", {
					headers: failure.headers,
					status: failure.status,
				})
			);
		}
		return Promise.resolve(page(match[1], url));
	};

	return {
		/** Steam answers every request with this until cleared with undefined. */
		failWith(next: Failure | undefined) {
			failure = next;
		},
		fetch: fakeFetch,
		/** Every URL the board asked for, in order. */
		requests,
		setBackpack(steamId: string, items: FakeItem[]) {
			backpacks.set(steamId, items);
		},
	};
}

export type FakeSteam = ReturnType<typeof createFakeSteam>;
