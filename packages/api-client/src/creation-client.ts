// Typed functions for one creation kind, built from its contract. The same
// factory serves loadouts, HUDs and scenes. Inputs are checked with the
// contract's schemas before they are sent, so the builder sees the same
// validation messages the server would return.

import { z } from "zod";

import { saveStateSchema, slugSchema } from "./contracts/common";
import type {
	ContractSchemas,
	CreationContract,
	CreationTypes,
} from "./contracts/creation";
import type { Transport } from "./transport";

export function createCreationClient<Contract extends CreationContract>(
	request: Transport,
	contract: ContractSchemas<Contract>
) {
	type Types = CreationTypes<Contract>;
	const base = `api/${contract.path}`;
	const at = (slug: string, suffix = "") =>
		`${base}/${slugSchema.parse(slug)}${suffix}`;

	return {
		/** Public documents, newest or most saved first, with the kind's filters. */
		browse: (query?: Types["BrowseQuery"]): Promise<Types["Page"]> =>
			request.json(base, contract.page, {
				query: z.parse(contract.browseQuery, query ?? {}),
			}),
		create: (input: Types["CreateInput"]): Promise<Types["Detail"]> =>
			request.json(base, contract.detail, {
				body: z.parse(contract.createInput, input),
				method: "POST",
			}),
		/** Copies a document the caller can read into the caller's own documents. */
		fork: (
			slug: string,
			input?: Types["ForkInput"]
		): Promise<Types["Detail"]> =>
			request.json(at(slug, "/fork"), contract.detail, {
				body: z.parse(contract.forkInput, input ?? {}),
				method: "POST",
			}),
		/** One document by share slug. Private documents answer only their owner. */
		get: (slug: string): Promise<Types["Detail"]> =>
			request.json(at(slug), contract.detail),
		/** The caller's own documents, every visibility, last edited first. */
		listMine: (query?: Types["ListQuery"]): Promise<Types["Page"]> =>
			request.json(`${base}/mine`, contract.page, {
				query: z.parse(contract.listQuery, query ?? {}),
			}),
		/** Documents the caller saved, last saved first. */
		listSaved: (query?: Types["ListQuery"]): Promise<Types["Page"]> =>
			request.json(`${base}/saved`, contract.page, {
				query: z.parse(contract.listQuery, query ?? {}),
			}),
		remove: (slug: string): Promise<void> =>
			request.send(at(slug), { method: "DELETE" }),
		save: (slug: string) =>
			request.json(at(slug, "/save"), saveStateSchema, { method: "PUT" }),
		unsave: (slug: string) =>
			request.json(at(slug, "/save"), saveStateSchema, { method: "DELETE" }),
		update: (
			slug: string,
			input: Types["UpdateInput"]
		): Promise<Types["Detail"]> =>
			request.json(at(slug), contract.detail, {
				body: z.parse(contract.updateInput, input),
				method: "PATCH",
			}),
	};
}

export type CreationClient<Contract extends CreationContract> = ReturnType<
	typeof createCreationClient<Contract>
>;
