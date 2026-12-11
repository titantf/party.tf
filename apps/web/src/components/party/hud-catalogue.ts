// Loads the catalogue once per visit, and again on retry. While it loads,
// and when the server cannot be reached, the builder says so; it never
// draws elements of its own instead.

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchCatalogue, HudApiError, type HudCatalogue } from "./hud-api";

export type CatalogueState =
	| { status: "loading" }
	| { catalogue: HudCatalogue; status: "ready" }
	| { message: string; offline: boolean; status: "failed" };

export function useCatalogue(): {
	retry: () => void;
	state: CatalogueState;
} {
	const [state, setState] = useState<CatalogueState>({ status: "loading" });
	const running = useRef<AbortController | null>(null);

	const load = useCallback(() => {
		running.current?.abort();
		const controller = new AbortController();
		running.current = controller;
		setState({ status: "loading" });
		fetchCatalogue(controller.signal).then(
			(catalogue) => setState({ catalogue, status: "ready" }),
			(error: unknown) => {
				if (controller.signal.aborted) {
					return;
				}
				setState({
					message:
						error instanceof Error ? error.message : "The catalogue failed",
					offline: error instanceof HudApiError && error.offline,
					status: "failed",
				});
			}
		);
	}, []);

	useEffect(() => {
		load();
		return () => running.current?.abort();
	}, [load]);

	return { retry: load, state };
}
