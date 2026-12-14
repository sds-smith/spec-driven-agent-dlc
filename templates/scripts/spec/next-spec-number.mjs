// Prints the next available spec/branch number: one more than the highest
// sequential (NNN-) prefix found in specs/ directories, local branches, or
// remote branches (via ls-remote, so no fetch is required). Timestamp-style
// prefixes (YYYYMMDD-HHMMSS-) are ignored. Usage:
//   node scripts/spec/next-spec-number.mjs [repo-root]
import console from "node:console";
import process from "node:process";
import { readdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = path.resolve(process.argv[2] ?? ".");

const sequentialNumber = (name) => {
  if (/^\d{8}-\d{6}-/.test(name)) return 0; // timestamp branch, not sequential
  const match = /^(\d{3,})-/.exec(name);
  return match ? Number.parseInt(match[1], 10) : 0;
};

const highest = (names) => names.reduce((max, name) => Math.max(max, sequentialNumber(name)), 0);

const git = (args) =>
  run("git", args, { cwd: root, timeout: 15000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });

let highestNumber = 0;

try {
  const entries = await readdir(path.join(root, "specs"), { withFileTypes: true });
  highestNumber = highest(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name));
} catch {
  // No specs directory yet.
}

try {
  const { stdout } = await git(["branch", "--format=%(refname:short)"]);
  highestNumber = Math.max(highestNumber, highest(stdout.split("\n")));

  const { stdout: remotes } = await git(["remote"]);
  for (const remote of remotes.split("\n").filter(Boolean)) {
    try {
      const { stdout: refs } = await git(["ls-remote", "--heads", remote]);
      highestNumber = Math.max(
        highestNumber,
        highest(refs.split("\n").map((line) => line.replace(/.*refs\/heads\//, ""))),
      );
    } catch {
      // Remote unreachable; local results still apply.
    }
  }
} catch {
  // Not a git repository; specs/ result still applies.
}

console.log(String(highestNumber + 1).padStart(3, "0"));
