import process from "node:process";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, URL } from "node:url";
import test from "node:test";

const script = fileURLToPath(new URL("./check-index.mjs", import.meta.url));
const header = "| Spec | Title | Decision | Status | Key paths | Supersedes / relationship |\n|---|---|---|---|---|---|\n";
const row = (number = "001", overrides = {}) => {
  const values = { number, title: "Example", decision: "Keep it", status: "Implemented; manual check open (T001)", paths: "`src/{a,b}.js`", relationship: "Foundation", ...overrides };
  return `| ${values.number} | ${values.title} | ${values.decision} | ${values.status} | ${values.paths} | ${values.relationship} |\n`;
};

async function run(t, { rows = row(), folders = ["001-example"], ci = false } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), "spec-index-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "specs"));
  await mkdir(path.join(root, "src"));
  for (const folder of folders) await mkdir(path.join(root, "specs", folder));
  for (const file of ["a.js", "b.js"]) await writeFile(path.join(root, "src", file), "");
  await writeFile(path.join(root, "specs/INDEX.md"), header + rows);
  const env = { ...process.env };
  delete env.CI;
  if (ci) env.CI = "1";
  return spawnSync(process.execPath, [script, root], { encoding: "utf8", env });
}

test("accepts annotated status, brace paths, and known relationship ranges", async (t) => {
  const result = await run(t, { rows: row() + row("002", { relationship: "Supersedes 001–002" }), folders: ["001-example", "002-next"] });
  assert.equal(result.status, 0, result.stderr);
});

for (const [name, options, message] of [
  ["missing number", { rows: row("") }, /missing or invalid spec number/i],
  ["duplicate row number", { rows: row() + row() }, /duplicate.*001/i],
  ["duplicate folder number", { folders: ["001-example", "001-other"] }, /duplicate.*001/i],
  ["numbering gap", { rows: row() + row("003"), folders: ["001-example", "003-third"] }, /missing spec number 002/i],
  ["folder without row", { folders: ["001-example", "002-next"] }, /002.*without.*row/i],
  ["row without folder", { rows: row() + row("002") }, /002.*without.*folder/i],
  ["bad status", { rows: row("001", { status: "Banana" }) }, /invalid status/i],
  ["missing key path", { rows: row("001", { paths: "`src/{a,missing}.js`" }) }, /nonexistent key path.*missing/i],
  ["unmarked key path", { rows: row("001", { paths: "src/missing.js" }) }, /key paths.*backtick/i],
  ["unknown superseded spec", { rows: row("001", { relationship: "Supersedes 099" }) }, /unknown.*099/i],
  ["unknown spec inside range", { rows: row("001", { relationship: "Supersedes 001–003" }) }, /unknown.*002/i],
  ["TODO decision in CI", { rows: row("001", { decision: "TODO: decide" }), ci: true }, /TODO decision/i],
  ["empty decision", { rows: row("001", { decision: "" }) }, /missing decision/i],
  ["spec folders but no rows", { rows: "" }, /no spec rows/i],
]) {
  test(`rejects ${name}`, async (t) => {
    const result = await run(t, options);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, message);
  });
}

test("accepts an empty index with no spec folders", async (t) => {
  const result = await run(t, { rows: "", folders: [] });
  assert.equal(result.status, 0, result.stderr);
});

test("accepts the draft row spec-specify writes", async (t) => {
  const result = await run(t, { rows: row("001", { status: "Draft", paths: "`specs/001-example`", relationship: "-" }), ci: true });
  assert.equal(result.status, 0, result.stderr);
});

test("permits TODO decisions outside CI", async (t) => {
  const result = await run(t, { rows: row("001", { decision: "TODO" }) });
  assert.equal(result.status, 0, result.stderr);
});
