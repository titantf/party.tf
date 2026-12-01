// Reports and moderation: any signed-in user reports a post once; a
// moderator hides it (it leaves every public view, its owner still sees it)
// or keeps it, and either decision resolves the open reports.

import { describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";

import { setTestModerators } from "../../src/security/moderator";
import { actAs, ok, type TestTrader } from "./setup/app";
import { setUpTradingBoard } from "./setup/board";
import { postListing, postSellOrder } from "./setup/posts";
import { scattergun, unusualCaptain } from "./setup/steam-items";

const SCAM = { details: "Asked for PayPal", reason: "real-money" };

let listingId: string;

const board = setUpTradingBoard(
	{ moderator: "Moderator", owner: "Owner", reporter: "Reporter" },
	async ({ moderator, owner, t }) => {
		setTestModerators([moderator.userId]);
		t.steam.setBackpack(owner.steamId, [
			unusualCaptain("11"),
			scattergun("12"),
		]);
		listingId = (await postListing(t, owner, ["11"])).id;
	}
);

/** The status a viewer (null: a visitor) gets for the listing's page. */
async function listingStatusAs(viewer: TestTrader | null): Promise<number> {
	actAs(viewer);
	const page = await board.t.call(tradingApi.listings.get, {
		params: { id: listingId },
	});
	return page.status;
}

describe("reports", () => {
	test("a signed-in user reports a post once", async () => {
		actAs(board.reporter);
		const report = ok(
			await board.t.call(tradingApi.listings.report, {
				body: SCAM,
				params: { id: listingId },
			})
		);
		expect(report).toMatchObject({
			reason: "real-money",
			reporterId: board.reporter.userId,
			state: "open",
			targetId: listingId,
			targetKind: "listing",
		});
		const twice = await board.t.call(tradingApi.listings.report, {
			body: SCAM,
			params: { id: listingId },
		});
		expect(twice.status).toBe(409);
	});

	test("reports need a sign-in, a known reason, and someone else's post", async () => {
		actAs(null);
		expect(
			(
				await board.t.call(tradingApi.listings.report, {
					body: SCAM,
					params: { id: listingId },
				})
			).status
		).toBe(401);
		actAs(board.reporter);
		const badReason = await board.t.call(tradingApi.listings.report, {
			body: { reason: "ugly" },
			params: { id: listingId },
		});
		expect(badReason.status).toBe(400);
		actAs(board.owner);
		const own = await board.t.call(tradingApi.listings.report, {
			body: SCAM,
			params: { id: listingId },
		});
		expect(own.status).toBe(400);
	});

	test("orders can be reported too", async () => {
		const { order } = await postSellOrder(board.t, board.owner, "12", {
			keys: 1,
			scrap: 0,
		});
		actAs(board.reporter);
		const report = ok(
			await board.t.call(tradingApi.classifieds.report, {
				body: { reason: "spam" },
				params: { id: order.id },
			})
		);
		expect(report.targetKind).toBe("classified");
	});
});

describe("moderation", () => {
	test("only moderators see the queue and decide", async () => {
		actAs(board.reporter);
		expect((await board.t.call(tradingApi.moderation.reports)).status).toBe(
			403
		);
		const hide = await board.t.call(tradingApi.moderation.visibility, {
			body: { hidden: true },
			params: { id: listingId },
		});
		expect(hide.status).toBe(403);
		actAs(null);
		expect((await board.t.call(tradingApi.moderation.reports)).status).toBe(
			401
		);
	});

	test("hiding a post takes it off the board and resolves its reports", async () => {
		actAs(board.reporter);
		ok(
			await board.t.call(tradingApi.listings.report, {
				body: SCAM,
				params: { id: listingId },
			})
		);

		actAs(board.moderator);
		const queue = ok(await board.t.call(tradingApi.moderation.reports));
		expect(queue.items.map((report) => report.targetId)).toEqual([listingId]);
		const decision = ok(
			await board.t.call(tradingApi.moderation.visibility, {
				body: { hidden: true, reason: "Real-money trade" },
				params: { id: listingId },
			})
		);
		expect(decision).toEqual({
			hidden: true,
			hiddenReason: "Real-money trade",
			id: listingId,
			resolvedReports: 1,
		});
		expect(ok(await board.t.call(tradingApi.moderation.reports)).total).toBe(0);
		const resolved = ok(
			await board.t.call(tradingApi.moderation.reports, {
				query: { state: "hidden" },
			})
		);
		expect(resolved.items[0]?.state).toBe("hidden");

		// Gone for the public and for other users, also from the trader page.
		expect(await listingStatusAs(null)).toBe(404);
		expect(ok(await board.t.call(tradingApi.listings.browse)).total).toBe(0);
		expect(
			(
				await board.t.call(tradingApi.trader, {
					params: { steamId: board.owner.steamId },
				})
			).status
		).toBe(404);
		expect(await listingStatusAs(board.reporter)).toBe(404);
		expect(
			(
				await board.t.call(tradingApi.listings.report, {
					body: SCAM,
					params: { id: listingId },
				})
			).status
		).toBe(404);

		// The owner still sees it, with the reason, and cannot bump it back up.
		actAs(board.owner);
		const own = ok(
			await board.t.call(tradingApi.listings.get, { params: { id: listingId } })
		);
		expect(own).toMatchObject({
			hidden: true,
			hiddenReason: "Real-money trade",
		});
		expect(
			ok(await board.t.call(tradingApi.listings.mine)).items[0]?.hidden
		).toBe(true);
		board.t.clock.advance(60 * 60 * 1000);
		expect(
			(
				await board.t.call(tradingApi.listings.bump, {
					params: { id: listingId },
				})
			).status
		).toBe(409);
	});

	test("keeping a post resolves its reports as kept; a hidden post can be restored", async () => {
		actAs(board.reporter);
		ok(
			await board.t.call(tradingApi.listings.report, {
				body: { reason: "spam" },
				params: { id: listingId },
			})
		);
		actAs(board.moderator);
		const kept = ok(
			await board.t.call(tradingApi.moderation.visibility, {
				body: { hidden: false },
				params: { id: listingId },
			})
		);
		expect(kept).toEqual({
			hidden: false,
			hiddenReason: null,
			id: listingId,
			resolvedReports: 1,
		});
		expect(
			ok(
				await board.t.call(tradingApi.moderation.reports, {
					query: { state: "kept" },
				})
			).total
		).toBe(1);

		ok(
			await board.t.call(tradingApi.moderation.visibility, {
				body: { hidden: true },
				params: { id: listingId },
			})
		);
		const restored = ok(
			await board.t.call(tradingApi.moderation.visibility, {
				body: { hidden: false },
				params: { id: listingId },
			})
		);
		expect(restored.resolvedReports).toBe(0);
		actAs(null);
		expect(
			ok(
				await board.t.call(tradingApi.listings.get, {
					params: { id: listingId },
				})
			).hidden
		).toBe(false);
	});

	test("deciding on an unknown post is a 404 for moderators only", async () => {
		const unknown = { params: { id: "0123456789abcdef01234567" } };
		actAs(null);
		expect(
			(
				await board.t.call(tradingApi.moderation.visibility, {
					body: { hidden: true },
					...unknown,
				})
			).status
		).toBe(401);
		actAs(board.moderator);
		expect(
			(
				await board.t.call(tradingApi.moderation.visibility, {
					body: { hidden: true },
					...unknown,
				})
			).status
		).toBe(404);
	});
});
