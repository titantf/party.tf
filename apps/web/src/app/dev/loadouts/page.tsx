import { notFound } from "next/navigation";

import LoadoutsCheck from "./loadouts-check";

/** Development-only page that saves and reads back a loadout from the web origin. */
export default function DevLoadoutsPage() {
	if (process.env.NODE_ENV === "production") {
		notFound();
	}
	return <LoadoutsCheck />;
}
