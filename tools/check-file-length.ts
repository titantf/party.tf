// Pre-commit guard: every staged source file stays under the line limit.
// Usage: bun tools/check-file-length.ts            (checks staged files)
//        bun tools/check-file-length.ts --all      (checks every tracked file)
//
// The limit is a design signal, not a cutting rule: a file that nears it does
// too much. Split it by responsibility into modules, and move repeated logic
// into one shared helper (tools/check-duplication.ts guards that part).

import { listFiles, sourceFilter } from "./lib/source-files";

const MAX_LINES = 500;

const SOURCE_EXTENSIONS = new Set([
	".cjs",
	".css",
	".js",
	".jsx",
	".mjs",
	".py",
	".sp",
	".ts",
	".tsx",
]);

async function countLines(path: string): Promise<number> {
	const file = Bun.file(path);
	if (!(await file.exists())) {
		return 0;
	}
	const text = await file.text();
	if (text.length === 0) {
		return 0;
	}
	const lines = text.split("\n").length;
	return text.endsWith("\n") ? lines - 1 : lines;
}

const scope = process.argv.includes("--all") ? "tracked" : "staged";
const files = (await listFiles(scope)).filter(sourceFilter(SOURCE_EXTENSIONS));
const counts = await Promise.all(
	files.map(async (path) => ({ lines: await countLines(path), path }))
);
const tooLong = counts.filter((entry) => entry.lines > MAX_LINES);

if (tooLong.length > 0) {
	console.error(
		`Files over ${MAX_LINES} lines. Redesign them into modules split by responsibility, with shared logic in one helper. Never cut a file at a line count.`
	);
	for (const entry of tooLong) {
		console.error(`  ${entry.path} (${entry.lines} lines)`);
	}
	process.exit(1);
}
