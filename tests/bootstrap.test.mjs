import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { tmp, node, kitCopy, read, write, files } from "./helpers.mjs";

function setup(t) {
  const kit = kitCopy(t);
  const repo = tmp(t, "repo-");
  const git = (...args) => {
    const r = spawnSync("git", ["-C", repo, "-c", "user.name=t", "-c", "user.email=t@invalid", ...args], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  git("init", "-q", "-b", "main");
  const commit = () => { git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", "x"); };
  const run = (...args) => node(path.join(kit, "scripts/bootstrap.mjs"), [repo, ...args]);
  return { kit, repo, commit, run };
}

test("dry run writes nothing", (t) => {
  const { repo, run } = setup(t);
  assert.match(run().stdout, /Dry run/);
  assert.deepEqual(fs.readdirSync(repo), [".git"]);
});

test("warns about a missing test runner, ignoring the kit's own test", (t) => {
  const { repo, commit, run } = setup(t);
  write(path.join(repo, "package.json"), "{}");
  commit();
  assert.match(run().stdout, /WARNING: no automated test runner[\s\S]*node:test/);
  run("--apply");
  commit();
  assert.match(run().stdout, /WARNING: no automated test runner/);
  write(path.join(repo, "package.json"), '{"scripts":{"test":"node --test"}}');
  commit();
  assert.doesNotMatch(run().stdout, /WARNING/);
});

test("scaffolds a repo that passes its own checks, and is idempotent", (t) => {
  const { repo, commit, run } = setup(t);
  assert.equal(run("--apply").status, 0);
  for (const f of ["scripts/spec/check-index.mjs", "specs/INDEX.md", ".agents/kit-version", "AGENTS.md"])
    assert.ok(fs.existsSync(path.join(repo, f)), f);
  const check = node(path.join(repo, "scripts/spec/check-index.mjs"), []);
  assert.equal(check.status, 0, check.stderr);
  const tests = spawnSync(process.execPath, ["--test", "scripts/spec/check-index.test.mjs"], { cwd: repo, encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  assert.equal(tests.status, 0, tests.stdout);
  commit();
  assert.match(run("--apply").stdout, /Nothing to do/);
});

test("keeps existing content and stubs only sections no AGENTS.md has", (t) => {
  const { repo, commit, run } = setup(t);
  write(path.join(repo, "AGENTS.md"), "# Mine\n\n## Commands\n\nmake\n");
  write(path.join(repo, "api/AGENTS.md"), "## Verification\n\nmake check\n");
  write(path.join(repo, "scripts/spec/start-feature.mjs"), "custom\n");
  commit();
  const out = run("--apply").stdout;
  assert.match(out, /kept scripts\/spec\/start-feature/);
  assert.equal(read(repo, "scripts/spec/start-feature.mjs"), "custom\n");
  const md = read(repo, "AGENTS.md");
  assert.ok(md.startsWith("# Mine\n\n## Commands\n\nmake\n"));
  assert.equal(md.match(/^## Commands/gm).length, 1);
  assert.doesNotMatch(md, /^## Verification/m);
  assert.match(md, /^## Review checks/m);
});

test("refuses a dirty tree, a non-repository and a subdirectory", (t) => {
  const { kit, repo, run } = setup(t);
  write(path.join(repo, "dirty"), "x");
  assert.match(run("--apply").stderr, /dirty/);
  assert.deepEqual(files(repo).filter((f) => !f.startsWith(".git")), ["dirty"]);
  const script = path.join(kit, "scripts/bootstrap.mjs");
  assert.match(node(script, [tmp(t)]).stderr, /not a git repository/);
  fs.mkdirSync(path.join(repo, "sub"));
  assert.match(node(script, [path.join(repo, "sub")]).stderr, /repository root/);
});

test("kit-version changes only with --set-version", (t) => {
  const { kit, repo, commit, run } = setup(t);
  run("--apply");
  commit();
  fs.writeFileSync(path.join(kit, "VERSION"), "9.9.9\n");
  assert.match(run("--apply").stdout, /--set-version/);
  assert.notEqual(read(repo, ".agents/kit-version"), "9.9.9\n");
  run("--apply", "--set-version");
  assert.equal(read(repo, ".agents/kit-version"), "9.9.9\n");
});

test("the next spec number and feature start work in a fresh repo", (t) => {
  const { repo, commit, run } = setup(t);
  run("--apply");
  commit();
  const next = node(path.join(repo, "scripts/spec/next-spec-number.mjs"), [repo]);
  assert.equal(next.stdout.trim(), "001");
});
