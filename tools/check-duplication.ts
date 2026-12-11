// Pre-commit guard: no copy-pasted blocks. A commit may not add or touch a file
// that shares a block of code with another file (or with itself); move the
// shared logic into one helper and import it instead.
// Usage: bun tools/check-duplication.ts            (clones that involve staged files)
//        bun tools/check-duplication.ts --all      (every clone in the repo)

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	listFiles,
	normalisePath,
	SKIPPED_GLOBS,
	sourceFilter,
} from "./lib/source-files";

const JSCPD = "jscpd@4.3.0";
const MIN_LINES = 6;
const MIN_TOKENS = 50;
const SCANNED_DIRS = ["apps", "packages", "tools"];
// Skipped for speed; the git filter in findClones is what makes the result exact.
const BUILD_OUTPUT_GLOBS = [
	"**/node_modules/**",
	"**/.next/**",
	"**/.turbo/**",
	"**/dist/**",
	"**/build/**",
];
const FORMATS = ["typescript", "tsx", "javascript", "jsx", "python"];
const SOURCE_EXTENSIONS = new Set([
	".cjs",
	".js",
	".jsx",
	".mjs",
	".py",
	".ts",
	".tsx",
]);

interface CloneSide {
	end: number;
	name: string;
	start: number;
}

interface Clone {
	firstFile: CloneSide;
	lines: number;
	secondFile: CloneSide;
}

async function findClones(root: string): Promise<Clone[]> {
	const outputDir = await mkdtemp(join(tmpdir(), "jscpd-"));
	try {
		const proc = Bun.spawn(
			[
				process.execPath,
				"x",
				JSCPD,
				"--silent",
				"--gitignore",
				"--min-lines",
				String(MIN_LINES),
				"--min-tokens",
				String(MIN_TOKENS),
				"--format",
				FORMATS.join(","),
				"--ignore",
				[...BUILD_OUTPUT_GLOBS, ...SKIPPED_GLOBS].join(","),
				"--reporters",
				"json",
				"--output",
				outputDir,
				...SCANNED_DIRS,
			],
			{ cwd: root, stderr: "inherit", stdout: "ignore" }
		);
		const exitCode = await proc.exited;
		if (exitCode !== 0) {
			throw new Error(`${JSCPD} exited with code ${exitCode}`);
		}
		const report = (await Bun.file(
			join(outputDir, "jscpd-report.json")
		).json()) as { duplicates: Clone[] };
		// Only files git tracks or would track: jscpd reads the root .gitignore
		// alone, so nested ignores (apps/web/.next) need this filter.
		const known = new Set(await listFiles("worktree"));
		const isSource = sourceFilter(SOURCE_EXTENSIONS);
		const keep = (path: string) => known.has(path) && isSource(path);
		return report.duplicates
			.map((clone) => ({
				...clone,
				firstFile: {
					...clone.firstFile,
					name: normalisePath(clone.firstFile.name, root),
				},
				secondFile: {
					...clone.secondFile,
					name: normalisePath(clone.secondFile.name, root),
				},
			}))
			.filter(
				(clone) => keep(clone.firstFile.name) && keep(clone.secondFile.name)
			);
	} finally {
		await rm(outputDir, { force: true, recursive: true });
	}
}

function describe(clone: Clone): string {
	const side = (file: CloneSide) => `${file.name}:${file.start}-${file.end}`;
	return `  ${side(clone.firstFile)}  =  ${side(clone.secondFile)}  (${clone.lines} lines)`;
}

const all = process.argv.includes("--all");
const staged = new Set(await listFiles("staged"));
if (!all && staged.size === 0) {
	process.exit(0);
}

const clones = await findClones(process.cwd());
const blocking = all
	? clones
	: clones.filter(
			(clone) =>
				staged.has(clone.firstFile.name) || staged.has(clone.secondFile.name)
		);

if (blocking.length > 0) {
	console.error(
		`Copy-pasted code (${MIN_LINES}+ lines). Move it into one shared helper and import it:`
	);
	for (const clone of blocking) {
		console.error(describe(clone));
	}
	process.exit(1);
}
