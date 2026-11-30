import { createAuth } from "@party.tf/auth";
import { createDb } from "@party.tf/db";

import { ENV } from "./env.server";

export const db = await createDb(ENV);
export const auth = createAuth(ENV, db);
