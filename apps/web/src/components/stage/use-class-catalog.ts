"use client";

// A class's TF2 item catalog for a loadout picker: null while it loads or
// when the site has none for that class (the merc then stands in stock).

import {
	type ClassCatalog,
	DEFAULT_ASSET_BASE,
	fetchCatalog,
	type TfClass,
} from "@party.tf/stage";
import { useEffect, useState } from "react";

export function useClassCatalog(cls: TfClass): ClassCatalog | null {
	const [catalog, setCatalog] = useState<ClassCatalog | null>(null);
	useEffect(() => {
		let live = true;
		setCatalog(null);
		fetchCatalog(DEFAULT_ASSET_BASE, cls)
			.then((found) => live && setCatalog(found))
			.catch(() => live && setCatalog(null));
		return () => {
			live = false;
		};
	}, [cls]);
	return catalog;
}
