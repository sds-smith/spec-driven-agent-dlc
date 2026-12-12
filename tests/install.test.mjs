import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { tmp, node, kitCopy, read, write, files } from "./helpers.mjs";

function setup(t) {
  const kit = kitCopy(t);
  const home = tmp(t, "home-");
  const run = (...args) => node(path.join(kit, "scripts/install.mjs"), ["--home", home, "--platform", "linux", ...args]);
  const ok = (...args) => {
    const r = run(...args);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  return { kit, home, run, ok };
}

test("dry run is the default and writes nothing", (t) => {
  const { home, ok } = setup(t);
  assert.match(ok(), /Dry run/);
  assert.deepEqual(files(home), []);
});

test("copy install puts skills and agents in every target, and --check passes", (t) => {
  const { home, ok } = setup(t);
  ok("--apply");
  for (const f of [
    ".agents/skills/spec-plan/references/plan-template.md",
    ".kiro/skills/spec-init/SKILL.md",
    ".agents/agents/_protocol.md",
    ".kiro/agents/spec-author.md",
    ".config/devin/agents/spec-author/AGENT.md",
    ".agents/kit/scripts/bootstrap.mjs",
    ".agents/kit/templates/scripts/spec/check-index.mjs",
  ]) assert.ok(fs.existsSync(path.join(home, f)), f);
  assert.ok(!fs.existsSync(path.join(home, ".kiro/agents/_protocol.md")));
  ok("--check");
  assert.match(ok("--apply"), /0 to write, 0 to remove/);
});

test("installed scripts can check and uninstall without the repository", (t) => {
  const { home } = setup(t);
  const kit = kitCopy(t);
  assert.equal(node(path.join(kit, "scripts/install.mjs"), ["--home", home, "--apply"]).status, 0);
  const installed = path.join(home, ".agents/kit/scripts/install.mjs");
  const check = node(installed, ["--home", home, "--check"]);
  assert.equal(check.status, 0, check.stderr);
  assert.equal(node(installed, ["--home", home, "--apply"]).status, 1);
  assert.equal(node(installed, ["--home", home, "--uninstall", "--apply"]).status, 0);
  assert.deepEqual(files(home), []);
});

test("never overwrites a file it did not install, even with --force", (t) => {
  const { home, run } = setup(t);
  const mine = path.join(home, ".kiro/agents/spec-author.md");
  write(mine, "mine\n");
  const r = run("--apply", "--force");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not installed by this kit/);
  assert.equal(read(mine), "mine\n");
  assert.ok(!fs.existsSync(path.join(home, ".agents")), "nothing else was written");
});

test("an edited installed file blocks update unless --force, and --check reports it", (t) => {
  const { home, run, ok } = setup(t);
  ok("--apply");
  const f = path.join(home, ".agents/skills/spec-plan/SKILL.md");
  fs.appendFileSync(f, "edit\n");
  assert.match(run("--check").stderr, /modified: .*spec-plan/);
  assert.match(run("--apply").stderr, /modified since install/);
  ok("--apply", "--force");
  ok("--check");
});

test("a new release updates files, removes stale ones and keeps the user's", (t) => {
  const { kit, home, run, ok } = setup(t);
  ok("--apply");
  write(path.join(home, ".kiro/skills/my-own/SKILL.md"), "mine\n");
  fs.rmSync(path.join(kit, "skills/spec-archeology"), { recursive: true });
  fs.writeFileSync(path.join(kit, "VERSION"), "9.9.9\n");
  const drift = run("--check").stderr;
  assert.match(drift, /stale: .*spec-archeology/);
  assert.match(drift, /version: installed/);
  ok("--apply");
  assert.ok(!fs.existsSync(path.join(home, ".kiro/skills/spec-archeology")));
  assert.ok(fs.existsSync(path.join(home, ".kiro/skills/my-own/SKILL.md")));
  ok("--check");
});

test("uninstall is a dry run by default, then removes only kit files", (t) => {
  const { home, ok } = setup(t);
  write(path.join(home, ".kiro/skills/my-own/SKILL.md"), "mine\n");
  ok("--apply");
  const edited = path.join(home, ".agents/skills/spec-plan/SKILL.md");
  fs.appendFileSync(edited, "edit\n");
  const before = files(home);
  ok("--uninstall");
  assert.deepEqual(files(home), before);
  assert.match(ok("--uninstall", "--apply"), /keep \(modified\)/);
  assert.deepEqual(files(home), [
    ".agents/kit/manifest.json",
    ".agents/skills/spec-plan/SKILL.md",
    ".kiro/skills/my-own/SKILL.md",
  ]);
  ok("--uninstall", "--force", "--apply");
  assert.deepEqual(files(home), [".kiro/skills/my-own/SKILL.md"]);
});

test("symlink mode tracks source edits and switches cleanly to copy", (t) => {
  const { kit, home, ok } = setup(t);
  ok("--mode", "symlink", "--apply");
  const skill = path.join(home, ".kiro/skills/spec-plan");
  assert.ok(fs.lstatSync(skill).isSymbolicLink());
  fs.appendFileSync(path.join(kit, "skills/spec-plan/SKILL.md"), "live\n");
  assert.match(read(skill, "SKILL.md"), /live/);
  ok("--check");
  const sources = files(kit);
  ok("--mode", "copy", "--apply");
  assert.ok(!fs.lstatSync(skill).isSymbolicLink());
  assert.deepEqual(files(kit), sources, "switching modes must not touch the repository");
  ok("--check");
  ok("--mode", "symlink", "--apply");
  ok("--uninstall", "--apply");
  assert.deepEqual(files(home), []);
  assert.deepEqual(files(kit), sources);
});

test("--deny-unlisted is opt-in and remembered by --check", (t) => {
  const { home, ok } = setup(t);
  const author = () => read(home, ".config/devin/agents/spec-author/AGENT.md");
  ok("--apply");
  assert.doesNotMatch(author(), /Write\(\*\*\)/);
  ok("--deny-unlisted", "--apply");
  assert.match(author(), /"Write\(\*\*\)"/);
  ok("--check");
});

test("--disable-kiro-import preserves other settings and uninstall restores them", (t) => {
  const { home, ok } = setup(t);
  const cfg = path.join(home, ".config/devin/config.json");
  write(cfg, '{"version":1}\n');
  ok("--disable-kiro-import", "--apply");
  assert.deepEqual(JSON.parse(read(cfg)), { version: 1, read_config_from: { kiro: false } });
  ok("--apply");
  ok("--uninstall", "--apply");
  assert.deepEqual(JSON.parse(read(cfg)), { version: 1 });
});

test("Windows puts Devin agents under AppData/Roaming", (t) => {
  const { kit, home } = setup(t);
  const r = node(path.join(kit, "scripts/install.mjs"), ["--home", home, "--platform", "win32"]);
  assert.match(r.stdout, /AppData.Roaming.devin.agents/);
});
