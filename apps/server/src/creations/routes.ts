// HTTP routes for one creation kind, mounted at /api/<contract.path>. Every
// input goes through the contract's zod schemas, every identity through the
// security guards (each call is marked SECURITY PASS), and the owner id of a
// new creation is always the signed-in user, never a request field.

import { slugSchema } from "@party.tf/api-client/contracts/common";
import type { CreationContract } from "@party.tf/api-client/contracts/creation";
import { type Context, Hono } from "hono";

import { limitBody, readJson, readParam, readQuery } from "../http/input";
import { optionalUser, requireUser } from "../security/guards";
import type { CreationKindConfig } from "./kind";
import { createCreationService } from "./service";

/** Bodies of requests that carry no document, such as a fork's new name. */
const SMALL_BODY_BYTES = 1024;

const readSlug = (c: Context) => readParam(c, "slug", slugSchema);

export function creationRoutes<Contract extends CreationContract>(
	kind: CreationKindConfig<Contract>
) {
	const { contract } = kind;
	const service = createCreationService(kind);
	const documentBody = limitBody(contract.limits.maxRequestBytes);
	const smallBody = limitBody(SMALL_BODY_BYTES);

	return (
		new Hono()
			// Anyone may browse public creations; no identity is read.
			.get("/", async (c) =>
				c.json(await service.browse(readQuery(c, contract.browseQuery)))
			)
			.get("/mine", async (c) => {
				// SECURITY PASS: sign-in required to list one's own creations.
				const { userId } = await requireUser(c);
				return c.json(
					await service.listMine(userId, readQuery(c, contract.listQuery))
				);
			})
			.get("/saved", async (c) => {
				// SECURITY PASS: sign-in required to list one's saved creations.
				const { userId } = await requireUser(c);
				return c.json(
					await service.listSaved(userId, readQuery(c, contract.listQuery))
				);
			})
			.post("/", documentBody, async (c) => {
				// SECURITY PASS: sign-in required to create; the owner is the session user.
				const { userId } = await requireUser(c);
				const input = await readJson(c, contract.createInput);
				return c.json(await service.create(userId, input), 201);
			})
			.get("/:slug", async (c) => {
				// SECURITY PASS: optional sign-in; private creations answer only their owner.
				const viewer = await optionalUser(c);
				const record = await service.loadReadable(readSlug(c), viewer?.userId);
				return c.json(await service.detail(record, viewer?.userId));
			})
			.patch("/:slug", documentBody, async (c) => {
				// SECURITY PASS: sign-in required; loadOwned asserts ownership.
				const { userId } = await requireUser(c);
				const slug = readSlug(c);
				const input = await readJson(c, contract.updateInput);
				const record = await service.loadOwned(slug, userId);
				return c.json(await service.update(record, input, userId));
			})
			.delete("/:slug", async (c) => {
				// SECURITY PASS: sign-in required; loadOwned asserts ownership.
				const { userId } = await requireUser(c);
				const record = await service.loadOwned(readSlug(c), userId);
				await service.remove(record);
				return c.body(null, 204);
			})
			.put("/:slug/save", async (c) => {
				// SECURITY PASS: sign-in required; only readable creations can be saved.
				const { userId } = await requireUser(c);
				const record = await service.loadReadable(readSlug(c), userId);
				return c.json(await service.save(record, userId));
			})
			.delete("/:slug/save", async (c) => {
				// SECURITY PASS: sign-in required; only readable creations can be unsaved.
				const { userId } = await requireUser(c);
				const record = await service.loadReadable(readSlug(c), userId);
				return c.json(await service.unsave(record, userId));
			})
			.post("/:slug/fork", smallBody, async (c) => {
				// SECURITY PASS: sign-in required; only readable creations can be forked.
				const { userId } = await requireUser(c);
				const slug = readSlug(c);
				const input = await readJson(c, contract.forkInput);
				const source = await service.loadReadable(slug, userId);
				return c.json(await service.fork(source, userId, input), 201);
			})
	);
}
