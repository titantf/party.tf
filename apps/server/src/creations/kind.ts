// What the server needs to know about one creation kind on top of its shared
// contract: where each browse filter looks in the payload, and any check the
// schema alone cannot make (the loadout item catalog).

import type { Issue, PageQuery } from "@party.tf/api-client/contracts/common";
import type {
	ContractSchemas,
	CreationContract,
	CreationTypes,
} from "@party.tf/api-client/contracts/creation";
import type { z } from "zod";

export type FilterKey<Contract extends CreationContract> = Exclude<
	keyof z.output<Contract["browseQuery"]>,
	keyof PageQuery | "sort"
>;

export interface CreationKindConfig<Contract extends CreationContract> {
	/** Async checks beyond the schema; issue paths are relative to the payload. */
	check?: (payload: CreationTypes<Contract>["Payload"]) => Promise<Issue[]>;
	contract: ContractSchemas<Contract>;
	/** Document path each browse filter matches, such as "payload.class". */
	filterPaths: Readonly<Record<FilterKey<Contract>, string>>;
}
