#!/usr/bin/env node
// Scaffolds one repository for the kit. Dry run unless --apply. Never overwrites.
//   bootstrap.mjs <repo> [--apply] [--set-version]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { KIT_ROOT, walk, posix, version } from "./lib.mjs";

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { apply: { type: "boolean" }, "set-version": { type: "boolean" } },
});
const die = (m) => { console.error(m); process.exit(1); };
const repo = path.resolve(positionals[0] ?? ".");

let status, top;
try {
  const git = (...a) => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  top = git("rev-parse", "--show-toplevel");
  status = git("status", "--porcelain");
} catch {
  die(`${repo} is not a git repository.`);
}
if (fs.realpathSync(top) !== fs.realpathSync(repo)) die(`Run on the repository root: ${top}`);
if (status) die("Working tree is dirty; commit or stash first.");

const at = (...p) => path.join(repo, ...p);
const template = (...p) => fs.readFileSync(path.join(KIT_ROOT, "templates", ...p), "utf8");
const readIf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
const plan = []; // [verb, relative path, content]
const notes = [];
const create = (rel, content) => {
  if (!fs.existsSync(at(rel))) plan.push(["create", rel, content]);
};
const append = (rel, addition) => {
  const have = readIf(at(rel));
  const gap = !have ? "" : have.endsWith("\n") ? "\n" : "\n\n";
  plan.push([have ? "append" : "create", rel, have + gap + addition]);
};

const scripts = path.join(KIT_ROOT, "templates/scripts");
for (const file of walk(scripts)) {
  const rel = posix(path.join("scripts", path.relative(scripts, file)));
  const content = fs.readFileSync(file, "utf8");
  create(rel, content);
  if (fs.existsSync(at(rel)) && readIf(at(rel)) !== content) notes.push(`kept ${rel} (differs from the kit's template)`);
}
create("specs/INDEX.md", template("specs/INDEX.md"));

const ignored = new Set(readIf(at(".gitignore")).split(/\r?\n/).map((l) => l.trim()));
const missing = template("gitignore").split("\n").filter((l) => l && !ignored.has(l));
if (missing.length) append(".gitignore", missing.join("\n") + "\n");

// A section present in any AGENTS.md, root or scoped, is not stubbed again.
function agentsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory())
      return ["node_modules", ".git", ".venv", "venv", "dist", "build"].includes(e.name) ? [] : agentsFiles(path.join(dir, e.name));
    return e.name === "AGENTS.md" ? [path.join(dir, e.name)] : [];
  });
}
const headings = new Set(agentsFiles(repo).flatMap((f) => [...readIf(f).matchAll(/^## +(.+?)\s*$/gm)].map((m) => m[1].toLowerCase())));
const stubs = template("agents-md-sections.md").split(/^(?=## )/m).filter((s) => s.startsWith("## "));
const needed = stubs.filter((s) => !headings.has(s.split("\n")[0].slice(3).trim().toLowerCase()));
if (needed.length) append("AGENTS.md", needed.map((s) => s.trimEnd()).join("\n\n") + "\n");

const pin = ".agents/kit-version";
const pinned = readIf(at(pin)).trim();
create(pin, version() + "\n");
if (pinned && pinned !== version()) {
  if (args["set-version"]) plan.push(["update", pin, version() + "\n"]);
  else notes.push(`${pin} is ${pinned}, kit is ${version()} (--set-version updates it)`);
}

for (const [verb, rel] of plan) console.log(`${verb}: ${rel}`);
notes.forEach((n) => console.log(`note: ${n}`));
if (!plan.length) console.log("Nothing to do.");
else if (!args.apply) console.log("Dry run. Add --apply to do it.");
else {
  for (const [, rel, content] of plan) {
    fs.mkdirSync(path.dirname(at(rel)), { recursive: true });
    fs.writeFileSync(at(rel), content);
  }
  console.log(`Applied ${plan.length} change(s).`);
}
