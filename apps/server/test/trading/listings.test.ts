// Outpost-style listings: haves verified against the poster's own backpack by
// asset id, wants checked against the catalog, trade offer links, browsing
// and search, and the trader page.

import { beforeEach, describe, expect, test } from "bun:test";

import { tradingApi } from "@party.tf/api-client/trading";
import type { ItemSpec } from "@party.tf/api-client/trading/item-spec";
import { MAX_LIVE_LISTINGS } from "@party.tf/api-client/trading/listing";

import { actAs, offerLink, ok } from "./setup/app";
import { setUpTradingBoard } from "./setup/board";
import { listingInput, postListing } from "./setup/posts";
import {
	australiumRocketLauncher,
	scattergun,
	unusualCaptain,
} from "./setup/steam-items";

const board = setUpTradingBoard(
	{ other: "Other", seller: "Seller" },
	({ other, seller, t }) => {
		t.steam.setBackpack(seller.steamId, [
			unusualCaptain("101", "Burning Flames", "Team Spirit"),
			australiumRocketLauncher("102"),
			scattergun("103", { tradable: false }),
		]);
		t.steam.setBackpack(other.steamId, [
			unusualCaptain("201", "Scorching Flames"),
		]);
	}
);

describe("posting a listing", () => {
	test("haves come from the poster's backpack and wants are named from the catalog", async () => {
		const listing = await postListing(board.t, board.seller, ["101"]);
		expect(listing.status).toBe("open");
		expect(listing.owner).toEqual({
			id: board.seller.userId,
			image: "https://avatars.example.test/Seller.jpg",
			name: "Seller",
			steamId: board.seller.steamId,
		});
		expect(listing.haves[0]?.name).toBe("Burning Flames Team Captain");
		expect(listing.haves[0]?.spec).toMatchObject({
			effect: 13,
			paint: 0xb8_38_3b,
		});
		const [itemWant, currencyWant, offersWant] = listing.wants;
		expect(itemWant?.kind === "item" && itemWant.item.name).toBe(
			"Australium Rocket Launcher"
		);
		expect(currencyWant).toEqual({
			kind: "currency",
			price: { keys: 50, scrap: 0 },
		});
		expect(offersWant).toEqual({ kind: "offers", text: "any unusual" });
	});

	test("an asset not in the poster's own backpack is refused", async () => {
		actAs(board.seller);
		const results = await Promise.all(
			[["999"], ["201"]].map((haves) =>
				board.t.call(tradingApi.listings.create, {
					body: listingInput(board.seller, haves),
				})
			)
		);
		for (const result of results) {
			expect(result.status).toBe(409);
			expect(result.error?.code).toBe("item_unavailable");
		}
		const untradable = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, ["103"]),
		});
		expect(untradable.error?.message).toContain("cannot be traded");
	});

	test("an item is in at most one live listing of its owner", async () => {
		const first = await postListing(board.t, board.seller, ["101"]);
		const again = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, ["101", "102"]),
		});
		expect(again.status).toBe(409);
		expect(again.error?.message).toContain(first.id);
		ok(
			await board.t.call(tradingApi.listings.close, {
				params: { id: first.id },
			})
		);
		await postListing(board.t, board.seller, ["101", "102"]);
	});

	test("the trade offer link must be Steam's format and the poster's own account", async () => {
		actAs(board.seller);
		const foreign = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, ["101"], {
				tradeOfferUrl: offerLink(board.other),
			}),
		});
		expect(foreign.status).toBe(400);
		expect(foreign.error?.issues?.[0]?.path).toBe("tradeOfferUrl");
		const malformed = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, ["101"], {
				tradeOfferUrl: "https://steamcommunity.com/id/seller",
			}),
		});
		expect(malformed.status).toBe(400);
	});

	test("wants are checked against the catalog", async () => {
		actAs(board.seller);
		const cases: { spec: ItemSpec; text: string }[] = [
			{ spec: { defindex: 999_999 }, text: "No item with defindex" },
			{ spec: { defindex: 13, paint: 0xb8_38_3b }, text: "cannot be painted" },
			{ spec: { defindex: 378, killstreak: 3 }, text: "not a weapon" },
			{ spec: { defindex: 378, effect: 4242 }, text: "Unknown unusual effect" },
			{
				spec: { defindex: 378, effect: 13, quality: "strange" },
				text: "Only unusual items",
			},
		];
		const results = await Promise.all(
			cases.map(({ spec }) =>
				board.t.call(tradingApi.listings.create, {
					body: listingInput(board.seller, ["101"], {
						wants: [{ kind: "item", spec }],
					}),
				})
			)
		);
		for (const [index, result] of results.entries()) {
			expect(result.status).toBe(400);
			expect(result.error?.message).toContain(cases[index]?.text ?? "");
			expect(result.error?.issues?.[0]?.path).toBe("wants.0.spec");
		}
	});

	test("bodies are validated and capped", async () => {
		actAs(board.seller);
		const extra = await board.t.call(tradingApi.listings.create, {
			body: {
				...listingInput(board.seller, ["101"]),
				ownerSteamId: board.other.steamId,
			},
		});
		expect(extra.status).toBe(400);
		expect(
			(await board.t.call(tradingApi.listings.create, { body: "{not json" }))
				.status
		).toBe(400);
		const huge = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, ["101"], { note: "x".repeat(70_000) }),
		});
		expect(huge.status).toBe(413);
		expect(huge.error?.code).toBe("payload_too_large");
	});

	test("posting needs a signed-in user with a linked Steam account", async () => {
		actAs(null);
		expect(
			(
				await board.t.call(tradingApi.listings.create, {
					body: listingInput(board.seller, ["101"]),
				})
			).status
		).toBe(401);
		actAs({ userId: board.seller.userId });
		expect(
			(
				await board.t.call(tradingApi.listings.create, {
					body: listingInput(board.seller, ["101"]),
				})
			).status
		).toBe(403);
	});

	test(`a trader has at most ${MAX_LIVE_LISTINGS} live listings`, async () => {
		const assets = Array.from(
			{ length: MAX_LIVE_LISTINGS + 1 },
			(_unused, index) => String(500 + index)
		);
		board.t.steam.setBackpack(
			board.seller.steamId,
			assets.map((id) => scattergun(id))
		);
		actAs(board.seller);
		await Promise.all(
			assets.slice(0, MAX_LIVE_LISTINGS).map(async (id) =>
				ok(
					await board.t.call(tradingApi.listings.create, {
						body: listingInput(board.seller, [id]),
					})
				)
			)
		);
		const over = await board.t.call(tradingApi.listings.create, {
			body: listingInput(board.seller, [assets.at(-1) ?? ""]),
		});
		expect(over.status).toBe(409);
		expect(over.error?.code).toBe("limit_reached");
	});
});

describe("editing a listing", () => {
	test("the owner can change haves, wants, note and link; haves are verified again", async () => {
		const listing = await postListing(board.t, board.seller, ["101"]);
		const updated = ok(
			await board.t.call(tradingApi.listings.update, {
				body: {
					haves: ["102"],
					note: "Now the launcher",
					wants: [{ kind: "offers", text: "keys" }],
				},
				params: { id: listing.id },
			})
		);
		expect(updated.haves.map((have) => have.assetId)).toEqual(["102"]);
		expect(updated.note).toBe("Now the launcher");
		const stolen = await board.t.call(tradingApi.listings.update, {
			body: { haves: ["201"] },
			params: { id: listing.id },
		});
		expect(stolen.error?.code).toBe("item_unavailable");
		const empty = await board.t.call(tradingApi.listings.update, {
			body: {},
			params: { id: listing.id },
		});
		expect(empty.status).toBe(400);
	});
});

describe("browsing", () => {
	beforeEach(async () => {
		await postListing(board.t, board.seller, ["101"]);
		board.t.clock.advance(1000);
		await postListing(board.t, board.other, ["201"], {
			wants: [
				{
					kind: "item",
					spec: { defindex: 378, effect: 13, quality: "unusual" },
				},
			],
		});
		actAs(null);
	});

	const browse = async (query: Record<string, string>) =>
		ok(await board.t.call(tradingApi.listings.browse, { query })).items.map(
			(listing) => listing.owner.name
		);

	test("newest first, filtered by item, quality, effect, paint and class", async () => {
		expect(await browse({})).toEqual(["Other", "Seller"]);
		expect(await browse({ defindex: "378", effect: "13" })).toEqual(["Seller"]);
		expect(await browse({ quality: "unusual" })).toEqual(["Other", "Seller"]);
		expect(await browse({ paint: String(0xb8_38_3b) })).toEqual(["Seller"]);
		expect(await browse({ class: "soldier" })).toEqual(["Other", "Seller"]);
		expect(await browse({ class: "soldier", defindex: "205" })).toEqual([]);
		expect(await browse({ effect: "14" })).toEqual(["Other"]);
	});

	test("side=want finds listings that would take an item", async () => {
		expect(
			await browse({ defindex: "378", effect: "13", side: "want" })
		).toEqual(["Other"]);
		expect(
			await browse({ defindex: "378", effect: "14", side: "want" })
		).toEqual([]);
		// The seller's want is an Australium Rocket Launcher.
		expect(
			await browse({ australium: "true", defindex: "205", side: "want" })
		).toEqual(["Seller"]);
	});

	test("a trader's page and their listings", async () => {
		const page = ok(
			await board.t.call(tradingApi.trader, {
				params: { steamId: board.seller.steamId },
			})
		);
		expect(page).toEqual({
			liveClassifieds: 0,
			liveListings: 1,
			trader: {
				id: board.seller.userId,
				image: "https://avatars.example.test/Seller.jpg",
				name: "Seller",
				steamId: board.seller.steamId,
			},
		});
		expect(await browse({ ownerId: board.seller.userId })).toEqual(["Seller"]);
		const unknown = await board.t.call(tradingApi.trader, {
			params: { steamId: "76561198999999999" },
		});
		expect(unknown.status).toBe(404);
		expect(
			(
				await board.t.call(tradingApi.trader, {
					params: { steamId: "not-a-steam-id" },
				})
			).status
		).toBe(400);
	});

	test("paging is bounded", async () => {
		const page = ok(
			await board.t.call(tradingApi.listings.browse, {
				query: { page: "2", pageSize: "1" },
			})
		);
		expect(page).toMatchObject({ page: 2, pageSize: 1, total: 2 });
		expect(page.items[0]?.owner.name).toBe("Seller");
		expect(
			(
				await board.t.call(tradingApi.listings.browse, {
					query: { pageSize: "500" },
				})
			).status
		).toBe(400);
	});
});
