// What this browser keeps between visits: the merc it last dressed and the
// mode it last picked. Storage can be switched off (private windows, strict
// settings); then nothing is kept and nothing breaks.

export function readStored(key: string): string | null {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

export function writeStored(key: string, value: string): void {
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Storage is off: the next visit starts from the defaults.
	}
}
