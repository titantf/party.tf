// Uploaded fonts: checked with the engine's own reader (the same error the
// compiler would give), drawn on the board through FontFace, kept in this
// browser's IndexedDB next to the layout, and sent to the compiler.

import {
	FontFileError,
	type FontInfo,
	type FontSource,
	type HudLayout,
	readFontInfo,
} from "@party.tf/hud";
import { useCallback, useEffect, useState } from "react";

import type { FontUpload } from "./hud-api";
import { uploadFamily } from "./hud-look";

export interface FontFile {
	bytes: Uint8Array<ArrayBuffer>;
	info: FontInfo;
	name: string;
}

const DB = "party-hud";
const STORE = "fonts";

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB, 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/** Runs one request on the font store; storage that is off gives undefined. */
async function inStore<T>(
	mode: IDBTransactionMode,
	run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
	try {
		const db = await openDb();
		return await new Promise<T>((resolve, reject) => {
			const request = run(db.transaction(STORE, mode).objectStore(STORE));
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		}).finally(() => db.close());
	} catch {
		// Storage is off (a private window): uploads live only in this visit.
	}
}

/** Reads a font file, or gives the engine's reason it cannot be used. */
export async function readFontFile(
	file: File
): Promise<FontFile | { error: string }> {
	const bytes = new Uint8Array(await file.arrayBuffer());
	try {
		return { bytes, info: readFontInfo(bytes), name: file.name };
	} catch (error) {
		if (error instanceof FontFileError) {
			return { error: `${file.name}: ${error.message}` };
		}
		throw error;
	}
}

async function showFace(id: string, bytes: Uint8Array<ArrayBuffer>) {
	const face = new FontFace(uploadFamily(id), bytes);
	await face.load();
	document.fonts.add(face);
}

/** A layout id for a new upload that no font of the layout has. */
export function newUploadId(layout: HudLayout): string {
	let index = 1;
	while (layout.fonts.some((font) => font.id === `upload${index}`)) {
		index += 1;
	}
	return `upload${index}`;
}

export interface FontFiles {
	add: (id: string, file: FontFile) => Promise<void>;
	files: ReadonlyMap<string, FontFile>;
	/** Upload fonts of the layout whose file this browser does not have. */
	missing: (layout: HudLayout) => FontSource[];
	remove: (id: string) => void;
	uploads: (layout: HudLayout) => FontUpload[];
}

export function useFontFiles(): FontFiles {
	const [files, setFiles] = useState<ReadonlyMap<string, FontFile>>(
		() => new Map()
	);

	useEffect(() => {
		let live = true;
		inStore<string[]>(
			"readonly",
			(store) => store.getAllKeys() as IDBRequest<string[]>
		).then(async (keys) => {
			const found = await Promise.all(
				(keys ?? []).map(async (id) => {
					const file = await inStore<FontFile>("readonly", (store) =>
						store.get(id)
					);
					if (file) {
						await showFace(id, file.bytes);
					}
					return [id, file] as const;
				})
			);
			const kept = new Map<string, FontFile>();
			for (const [id, file] of found) {
				if (file) {
					kept.set(id, file);
				}
			}
			if (live && kept.size > 0) {
				setFiles((current) => new Map([...kept, ...current]));
			}
		});
		return () => {
			live = false;
		};
	}, []);

	const add = useCallback(async (id: string, file: FontFile) => {
		await showFace(id, file.bytes);
		await inStore("readwrite", (store) => store.put(file, id));
		setFiles((current) => new Map(current).set(id, file));
	}, []);

	const remove = useCallback((id: string) => {
		inStore("readwrite", (store) => store.delete(id));
		setFiles((current) => {
			const next = new Map(current);
			next.delete(id);
			return next;
		});
	}, []);

	const missing = useCallback(
		(layout: HudLayout) =>
			layout.fonts.filter(
				(font) => font.kind === "upload" && !files.has(font.id)
			),
		[files]
	);

	const uploads = useCallback(
		(layout: HudLayout) =>
			layout.fonts.flatMap((font) => {
				const file = font.kind === "upload" ? files.get(font.id) : undefined;
				return file
					? [{ file: new Blob([file.bytes]), id: font.id, name: file.name }]
					: [];
			}),
		[files]
	);

	return { add, files, missing, remove, uploads };
}
