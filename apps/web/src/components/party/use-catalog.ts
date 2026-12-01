"use client";

// The TF2 item catalog of one class, fetched once a page by the stage.

import {
	type ClassCatalog,
	DEFAULT_ASSET_BASE,
	fetchCatalog,
	type TfClass,
} from "@party.tf/stage";
import { useEffect, useState } from "react";

export type CatalogState =
	| { catalog: ClassCatalog; state: "ready" }
	| { catalog: null; state: "loading" | "failed" };

const LOADING: CatalogState = { catalog: null, state: "loading" };

export function useCatalog(cls: TfClass): CatalogState {
	const [loaded, setLoaded] = useState<{
		answer: CatalogState;
		cls: TfClass;
	} | null>(null);

	useEffect(() => {
		let live = true;
		fetchCatalog(DEFAULT_ASSET_BASE, cls)
			.then((catalog): CatalogState => ({ catalog, state: "ready" }))
			.catch((): CatalogState => ({ catalog: null, state: "failed" }))
			.then((answer) => {
				if (live) {
					setLoaded({ answer, cls });
				}
			});
		return () => {
			live = false;
		};
	}, [cls]);

	// The catalog of the class before this one never stands in for this one.
	return loaded?.cls === cls ? loaded.answer : LOADING;
}
