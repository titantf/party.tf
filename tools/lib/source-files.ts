// Shared by the pre-commit guards: which files count as hand-written source,
// and how to list the staged or tracked ones.

// Vendored or generated paths that we do not write by hand.
const SKIPPED_PREFIXES = [
	".agents/",
	".claude/",
	".cursor/",
	"apps/fumadocs/.source/",
];
const SKIPPED_SUFFIXES = [".d.ts", ".gen.ts", "/env.ts", "/sw.js"];
const TRAILING_SLASHES = /\/+$/;

export const SKIPPED_GLOBS = SKIPPED_PREFIXES.map((prefix) => `${prefix}**`);

export function extensionOf(path: string): string {
	const dot = path.lastIndexOf(".");
	return dot === -1 ? "" : path.slice(dot);
}

export function isHandWritten(path: string): boolean {
	if (SKIPPED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
		return false;
	}
	return !SKIPPED_SUFFIXES.some((suffix) => path.endsWith(suffix));
}

/** Hand-written files whose extension is in `extensions`. */
export function sourceFilter(
	extensions: ReadonlySet<string>
): (path: string) => boolean {
	return (path) => extensions.has(extensionOf(path)) && isHandWritten(path);
}

/** Paths relative to the repo root, with forward slashes. */
export function normalisePath(path: string, root: string): string {
	const forward = path.replaceAll("\\", "/");
	const base = `${root.replaceAll("\\", "/").replace(TRAILING_SLASHES, "")}/`;
	return forward.startsWith(base) ? forward.slice(base.length) : forward;
}

/** Staged (added, copied, modified, renamed) files, or every tracked file with `all`. */
export async function listFiles(all: boolean): Promise<string[]> {
	const args = all
		? ["git", "ls-files", "-z"]
		: ["git", "diff", "--cached", "--name-only", "-z", "--diff-filter=ACMR"];
	const proc = Bun.spawn(args, { stderr: "inherit", stdout: "pipe" });
	const output = await new Response(proc.stdout).text();
	const exitCode = await proc.exited;
	if (exitCode !== 0) {
		throw new Error(`git exited with code ${exitCode}`);
	}
	return output.split("\0").filter((path) => path.length > 0);
}
