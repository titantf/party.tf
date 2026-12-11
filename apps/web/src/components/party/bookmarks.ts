"use client";

// Bookmarked trades, the way TF2 Outpost had them. Kept in this browser, so
// they work before anyone has signed in; an account can take them over later.

import { useEffect, useState } from "react";

import { readStored, writeStored } from "./stored";

const KEY = "party.tf:bookmarks";

/** The trade ids saved here; anything else in storage is ignored. */
function recall(): string[] {
	try {
		const saved: unknown = JSON.parse(readStored(KEY) ?? "[]");
		return Array.isArray(saved)
			? saved.filter((id): id is string => typeof id === "string")
			: [];
	} catch {
		return [];
	}
}

export function useBookmarks() {
	const [ids, setIds] = useState<readonly string[]>([]);

	useEffect(() => {
		setIds(recall());
	}, []);

	function toggle(id: string) {
		const next = ids.includes(id)
			? ids.filter((kept) => kept !== id)
			: [...ids, id];
		setIds(next);
		writeStored(KEY, JSON.stringify(next));
	}

	return { ids, toggle };
}
