"use client";

// The menu's memory: the mode picked in the lobby. It lives above the
// screens, so the frame can turn the rec room to that mode's station while
// the lobby only says which one. This browser keeps the last pick.

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

import { readStored, writeStored } from "./stored";
import { isToolId, TOOLS, type ToolId } from "./tools";

/** Where this browser keeps the mode it last picked. */
const LAST_MODE = "party.tf:mode";

interface Menu {
	mode: ToolId;
	pick: (mode: ToolId) => void;
	/** Moves along the modes, wrapping at both ends. */
	step: (by: 1 | -1) => void;
}

const MenuContext = createContext<Menu | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
	const [mode, setMode] = useState<ToolId>(TOOLS[0].id);

	useEffect(() => {
		const last = readStored(LAST_MODE) ?? "";
		if (isToolId(last)) {
			setMode(last);
		}
	}, []);

	const pick = useCallback((next: ToolId) => {
		setMode(next);
		writeStored(LAST_MODE, next);
	}, []);

	const menu = useMemo(
		(): Menu => ({
			mode,
			pick,
			step(by) {
				const now = TOOLS.findIndex((tool) => tool.id === mode);
				pick(TOOLS[(now + by + TOOLS.length) % TOOLS.length].id);
			},
		}),
		[mode, pick]
	);

	return <MenuContext.Provider value={menu}>{children}</MenuContext.Provider>;
}

export function useMenu(): Menu {
	const menu = useContext(MenuContext);
	if (!menu) {
		throw new Error("useMenu needs a MenuProvider above it");
	}
	return menu;
}
