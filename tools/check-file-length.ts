// Pre-commit guard: every staged source file stays under the line limit.
// Usage: bun tools/check-file-length.ts            (checks staged files)
//        bun tools/check-file-length.ts --all      (checks every tracked file)

const MAX_LINES = 500;

const SOURCE_EXTENSIONS = new Set([
	".cjs",
	".css",
	".js",
	".jsx",
	".mjs",
	".sp",
	".ts",
	".tsx",
]);

// Vendored or generated paths that we do not write by hand.
const SKIPPED_PREFIXES = [
	".agents/",
	".claude/",
	".cursor/",
	"apps/fumadocs/.source/",
];
const SKIPPED_SUFFIXES = [".d.ts", ".gen.ts", "/env.ts", "/sw.js"];

function extensionOf(path: string): string {
	const dot = path.lastIndexOf(".");
	return dot === -1 ? "" : path.slice(dot);
}

function isChecked(path: string): boolean {
	if (!SOURCE_EXTENSIONS.has(extensionOf(path))) {
		return false;
	}
	if (SKIPPED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
		return false;
	}
	return !SKIPPED_SUFFIXES.some((suffix) => path.endsWith(suffix));
}

async function listFiles(all: boolean): Promise<string[]> {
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

const files = (await listFiles(process.argv.includes("--all"))).filter(
	isChecked
);
const counts = await Promise.all(
	files.map(async (path) => ({ lines: await countLines(path), path }))
);
const tooLong = counts.filter((entry) => entry.lines > MAX_LINES);

if (tooLong.length > 0) {
	console.error(`Files over ${MAX_LINES} lines. Split them before committing.`);
	for (const entry of tooLong) {
		console.error(`  ${entry.path} (${entry.lines} lines)`);
	}
	process.exit(1);
}
