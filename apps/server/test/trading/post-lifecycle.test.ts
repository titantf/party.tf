// What every post goes through, checked on listings and classifieds orders:
// only the owner may edit, close or bump; bumping has a cooldown and checks
// the items are still owned; closed posts are read-only.

import { describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";
import { BUMP_COOLDOWN_MS } from "@party.tf/api-client/trading/posts";

import { INVENTORY_TTL_MS } from "../../src/trading/inventory/inventory-service";
import { actAs, ok } from "./setup/app";
import { setUpTradingBoard } from "./setup/board";
import { postListing, postSellOrder } from "./setup/posts";
import { scattergun, unusualCaptain } from "./setup/steam-items";

const board = setUpTradingBoard(
	{ owner: "Owner", stranger: "Stranger" },
	({ owner, stranger, t }) => {
		t.steam.setBackpack(owner.steamId, [
			unusualCaptain("11"),
			scattergun("12"),
		]);
		t.steam.setBackpack(stranger.steamId, [scattergun("21")]);
	}
);

describe("ownership", () => {
	test("only the owner may edit, close or bump a listing", async () => {
		const listing = await postListing(board.t, board.owner, ["11"]);
		const params = { id: listing.id };
		actAs(board.stranger);
		const attempts = [
			await board.t.call(tradingApi.listings.update, {
				body: { note: "mine now" },
				params,
			}),
			await board.t.call(tradingApi.listings.close, { params }),
			await board.t.call(tradingApi.listings.bump, { params }),
		];
		expect(attempts.map((result) => result.status)).toEqual([403, 403, 403]);
		actAs(null);
		expect(
			(await board.t.call(tradingApi.listings.close, { params })).status
		).toBe(401);
		expect(
			ok(await board.t.call(tradingApi.listings.get, { params })).note
		).toBe("Quick trades, add me");
	});

	test("only the owner may edit, close or bump an order", async () => {
		const { order } = await postSellOrder(board.t, board.owner, "12", {
			keys: 0,
			scrap: 18,
		});
		const params = { id: order.id };
		actAs(board.stranger);
		const update = await board.t.call(tradingApi.classifieds.update, {
			body: { price: { keys: 0, scrap: 1 } },
			params,
		});
		expect(update.status).toBe(403);
		expect(
			(await board.t.call(tradingApi.classifieds.close, { params })).status
		).toBe(403);
		expect(
			(await board.t.call(tradingApi.classifieds.bump, { params })).status
		).toBe(403);
	});

	test("unknown and malformed ids are 404, and kinds do not mix", async () => {
		const listing = await postListing(board.t, board.owner, ["11"]);
		expect(
			(
				await board.t.call(tradingApi.listings.get, {
					params: { id: "0123456789abcdef01234567" },
				})
			).status
		).toBe(404);
		expect(
			(await board.t.call(tradingApi.listings.get, { params: { id: "nope" } }))
				.status
		).toBe(404);
		expect(
			(
				await board.t.call(tradingApi.classifieds.get, {
					params: { id: listing.id },
				})
			).status
		).toBe(404);
	});
});

describe("bumping", () => {
	test("a post can be bumped once per cooldown and moves back to the top", async () => {
		const first = await postListing(board.t, board.owner, ["11"]);
		board.t.clock.advance(1000);
		await postListing(board.t, board.stranger, ["21"]);
		actAs(board.owner);
		const early = await board.t.call(tradingApi.listings.bump, {
			params: { id: first.id },
		});
		expect(early.status).toBe(429);
		expect(early.error?.code).toBe("bump_cooldown");
		expect(early.error?.retryAt).toBe(
			new Date(Date.parse(first.bumpedAt) + BUMP_COOLDOWN_MS).toISOString()
		);

		board.t.clock.advance(BUMP_COOLDOWN_MS);
		const bumped = ok(
			await board.t.call(tradingApi.listings.bump, { params: { id: first.id } })
		);
		expect(bumped.bumpedAt).toBe(board.t.clock.now().toISOString());
		expect(bumped.nextBumpAt).toBe(
			new Date(board.t.clock.ms() + BUMP_COOLDOWN_MS).toISOString()
		);
		const top = ok(await board.t.call(tradingApi.listings.browse)).items.map(
			(listing) => [listing.owner.name, listing.status]
		);
		expect(top).toEqual([
			["Owner", "bumped"],
			["Stranger", "open"],
		]);
		expect(
			(
				await board.t.call(tradingApi.listings.bump, {
					params: { id: first.id },
				})
			).status
		).toBe(429);
	});

	test("two bumps sent at once do not both pass", async () => {
		const listing = await postListing(board.t, board.owner, ["11"]);
		board.t.clock.advance(BUMP_COOLDOWN_MS);
		const results = await Promise.all([
			board.t.call(tradingApi.listings.bump, { params: { id: listing.id } }),
			board.t.call(tradingApi.listings.bump, { params: { id: listing.id } }),
		]);
		expect(results.map((result) => result.status).sort()).toEqual([200, 429]);
	});

	test("a bump checks the items are still in the owner's backpack", async () => {
		const listing = await postListing(board.t, board.owner, ["11"]);
		const { order } = await postSellOrder(board.t, board.owner, "12", {
			keys: 1,
			scrap: 0,
		});
		board.t.steam.setBackpack(board.owner.steamId, []);
		board.t.clock.advance(Math.max(BUMP_COOLDOWN_MS, INVENTORY_TTL_MS));
		const gone = await board.t.call(tradingApi.listings.bump, {
			params: { id: listing.id },
		});
		expect(gone.status).toBe(409);
		expect(gone.error?.code).toBe("item_unavailable");
		expect(
			(
				await board.t.call(tradingApi.classifieds.bump, {
					params: { id: order.id },
				})
			).error?.code
		).toBe("item_unavailable");
	});
});

describe("closing", () => {
	test("a closed post leaves the live board and cannot be edited or bumped", async () => {
		const listing = await postListing(board.t, board.owner, ["11"]);
		const closed = ok(
			await board.t.call(tradingApi.listings.close, {
				params: { id: listing.id },
			})
		);
		expect(closed.status).toBe("closed");
		expect(closed.closedAt).toBe(board.t.clock.now().toISOString());
		board.t.clock.advance(BUMP_COOLDOWN_MS);
		const params = { id: listing.id };
		expect(
			(await board.t.call(tradingApi.listings.bump, { params })).status
		).toBe(409);
		expect(
			(
				await board.t.call(tradingApi.listings.update, {
					body: { note: "again" },
					params,
				})
			).status
		).toBe(409);
		expect(
			(await board.t.call(tradingApi.listings.close, { params })).status
		).toBe(409);

		expect(ok(await board.t.call(tradingApi.listings.browse)).total).toBe(0);
		expect(
			ok(
				await board.t.call(tradingApi.listings.browse, {
					query: { state: "closed" },
				})
			).total
		).toBe(1);
		const mine = ok(
			await board.t.call(tradingApi.listings.mine, {
				query: { state: "closed" },
			})
		);
		expect(mine.items.map((item) => item.id)).toEqual([listing.id]);
	});

	test("a trader's own list needs a sign-in and shows only their posts", async () => {
		await postListing(board.t, board.owner, ["11"]);
		await postListing(board.t, board.stranger, ["21"]);
		actAs(null);
		expect((await board.t.call(tradingApi.listings.mine)).status).toBe(401);
		actAs(board.stranger);
		const mine = ok(await board.t.call(tradingApi.listings.mine));
		expect(mine.items.map((item) => item.owner.name)).toEqual(["Stranger"]);
	});
});
