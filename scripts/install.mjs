#!/usr/bin/env node
// Installs the kit into global locations. Dry run unless --apply.
//   install.mjs [--mode copy|symlink] [--deny-unlisted] [--disable-kiro-import] [--force] [--apply]
//   install.mjs --check
//   install.mjs --uninstall [--force] [--apply]
// --home <dir> and --platform <name> redirect the targets (tests).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { KIT_ROOT, agentNames, renderAgent, readJson, walk, sha, version, devinAgentPath, kiroAgentPath } from "./lib.mjs";

const { values: args } = parseArgs({
  options: {
    apply: { type: "boolean" }, check: { type: "boolean" }, uninstall: { type: "boolean" },
    mode: { type: "string" }, force: { type: "boolean" }, "deny-unlisted": { type: "boolean" },
    "disable-kiro-import": { type: "boolean" }, home: { type: "string" }, platform: { type: "string" },
  },
});
const die = (m) => { console.error(m); process.exit(1); };

const platform = args.platform ?? process.platform;
const home = path.resolve(args.home ?? os.homedir());
const agentsHome = path.join(home, ".agents");
const kiroHome = path.join(home, ".kiro");
const devinHome = platform === "win32"
  ? path.join((!args.home && process.env.APPDATA) || path.join(home, "AppData", "Roaming"), "devin")
  : path.join(home, ".config", "devin");
const kitHome = path.join(agentsHome, "kit");
const manifestFile = path.join(kitHome, "manifest.json");
const devinConfig = path.join(devinHome, "config.json");

const old = fs.existsSync(manifestFile)
  ? readJson(manifestFile)
  : { version: null, mode: "copy", denyUnlisted: false, files: {}, dirs: [] };
const mode = args.mode ?? (args.check ? old.mode : "copy");
if (!["copy", "symlink"].includes(mode)) die(`--mode must be copy or symlink, not ${mode}`);
const denyUnlisted = args["deny-unlisted"] ?? (args.check ? old.denyUnlisted : false);
if (denyUnlisted && mode === "symlink") die("--deny-unlisted renders agents at install time; use --mode copy.");

const lstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
// True when running from ~/.agents/kit itself: fine for --check and --uninstall only.
const fromInstalled = real(KIT_ROOT) === real(kitHome);

function sourceUnits() {
  const units = [];
  const dir = (src, dest) => {
    if (mode === "symlink") units.push({ src, dest, dir: true });
    else for (const f of walk(src)) units.push({ src: f, dest: path.join(dest, path.relative(src, f)) });
  };
  const file = (src, dest) => units.push({ src, dest });
  const root = (...p) => path.join(KIT_ROOT, ...p);
  for (const e of fs.readdirSync(root("skills"), { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    for (const base of [agentsHome, kiroHome]) dir(root("skills", e.name), path.join(base, "skills", e.name));
  }
  for (const f of fs.readdirSync(root("agents"))) file(root("agents", f), path.join(agentsHome, "agents", f));
  const overlays = denyUnlisted ? [readJson(root("permissions.json"))] : null;
  for (const name of agentNames()) {
    const out = overlays && renderAgent(name, { overlays, denyUnlisted });
    const kiro = path.join(kiroHome, kiroAgentPath(name));
    const devin = path.join(devinHome, devinAgentPath(name));
    if (out) units.push({ dest: kiro, content: out.kiro }, { dest: devin, content: out.devin });
    else {
      file(root("dist/kiro", kiroAgentPath(name)), kiro);
      file(root("dist/devin", devinAgentPath(name)), devin);
    }
  }
  if (!fromInstalled) {
    for (const f of ["VERSION", "permissions.json"]) file(root(f), path.join(kitHome, f));
    for (const d of ["agents", "skills", "dist", "templates", "scripts"]) dir(root(d), path.join(kitHome, d));
  }
  return units;
}

const content = (u) => u.content !== undefined ? Buffer.from(u.content) : fs.readFileSync(u.src);
const record = (u) => mode === "symlink" ? { kind: "link", target: u.src } : { kind: "copy", hash: sha(content(u)) };
function matchesRecord(dest, r) {
  const st = lstat(dest);
  if (!st) return false;
  if (r.kind === "link") return st.isSymbolicLink() && path.resolve(path.dirname(dest), fs.readlinkSync(dest)) === path.resolve(r.target);
  return st.isFile() && sha(fs.readFileSync(dest)) === r.hash;
}

function removeEntry(dest, r) {
  if (r.kind === "link") fs.unlinkSync(dest);
  else fs.rmSync(dest, { force: true });
}
function pruneDirs(dirs) {
  for (const d of [...dirs].sort((a, b) => b.length - a.length)) {
    const st = lstat(d);
    if (st?.isDirectory() && !fs.readdirSync(d).length) fs.rmdirSync(d);
  }
}
function mkdirs(dir, created) {
  if (lstat(dir)) return;
  mkdirs(path.dirname(dir), created);
  fs.mkdirSync(dir);
  created.add(dir);
}
const writeManifest = (m) => fs.writeFileSync(manifestFile, JSON.stringify(m, null, 2) + "\n");

function kiroImport() {
  let cfg = {};
  if (fs.existsSync(devinConfig)) {
    try { cfg = readJson(devinConfig); }
    catch { die(`${devinConfig} is not plain JSON; add "read_config_from": {"kiro": false} by hand.`); }
  }
  return cfg;
}

// ---------------------------------------------------------------- check
if (args.check) {
  if (!old.version) die("Not installed (no manifest).");
  const drift = [];
  for (const [dest, r] of Object.entries(old.files))
    if (!matchesRecord(dest, r)) drift.push(`${lstat(dest) ? "modified" : "missing"}: ${dest}`);
  const units = sourceUnits();
  const wanted = new Set(units.map((u) => u.dest));
  for (const u of units) {
    const r = old.files[u.dest];
    const want = record(u);
    if (!r) drift.push(`not installed: ${u.dest}`);
    else if (r.kind !== want.kind || r.hash !== want.hash || r.target !== want.target) drift.push(`outdated: ${u.dest}`);
  }
  if (!fromInstalled)
    for (const dest of Object.keys(old.files)) if (!wanted.has(dest)) drift.push(`stale: ${dest}`);
  if (old.version !== version()) drift.push(`version: installed ${old.version}, kit ${version()}`);
  if (old.devinKiroImport && kiroImport().read_config_from?.kiro !== false) drift.push(`changed: ${devinConfig} (Kiro import)`);
  if (drift.length) die(drift.join("\n"));
  console.log(`Installed v${old.version} (${old.mode}) matches the kit.`);
  process.exit(0);
}

// ---------------------------------------------------------------- uninstall
if (args.uninstall) {
  if (!old.version) die("Not installed (no manifest); nothing to remove.");
  const kept = {};
  for (const [dest, r] of Object.entries(old.files)) {
    if (!lstat(dest)) continue;
    if (!matchesRecord(dest, r) && !args.force) { kept[dest] = r; console.log(`keep (modified): ${dest}`); continue; }
    console.log(`remove: ${dest}`);
    if (args.apply) removeEntry(dest, r);
  }
  if (old.devinKiroImport) {
    console.log(`restore: Kiro import setting in ${devinConfig}`);
    if (args.apply) {
      const cfg = kiroImport();
      const { previous } = old.devinKiroImport;
      if (cfg.read_config_from?.kiro === false) {
        if (previous === null) delete cfg.read_config_from.kiro;
        else cfg.read_config_from.kiro = previous;
        if (!Object.keys(cfg.read_config_from).length) delete cfg.read_config_from;
        fs.writeFileSync(devinConfig, JSON.stringify(cfg, null, 2) + "\n");
      }
    }
  }
  if (args.apply) {
    if (Object.keys(kept).length) writeManifest({ ...old, files: kept, devinKiroImport: undefined });
    else fs.rmSync(manifestFile);
    pruneDirs(old.dirs);
    console.log("Uninstalled.");
  } else console.log("Dry run. Add --apply to do it.");
  process.exit(0);
}

// ---------------------------------------------------------------- install
if (fromInstalled) die("Run install from the kit repository, not from ~/.agents/kit.");
const units = sourceUnits();
const wanted = new Map(units.map((u) => [u.dest, record(u)]));
const removals = [];
const conflicts = [];
const kept = [];
for (const [dest, r] of Object.entries(old.files)) {
  if (wanted.get(dest)?.kind === r.kind) continue;
  if (!lstat(dest)) continue;
  if (matchesRecord(dest, r) || args.force) removals.push([dest, r]);
  else if (wanted.has(dest)) conflicts.push(`${dest} (modified since install; --force replaces it)`);
  else kept.push([dest, r]);
}
const removedLinks = removals.filter(([, r]) => r.kind === "link").map(([d]) => d);
const removed = new Set(removals.map(([d]) => d));
// A directory left holding nothing but files we are removing counts as absent.
const emptied = (d) => lstat(d)?.isDirectory() && walk(d).every((f) => removed.has(f));
const writes = [];
for (const u of units) {
  const want = wanted.get(u.dest);
  const behindRemoved = removedLinks.some((l) => inside(u.dest, l)) || removed.has(u.dest) || (u.dir && emptied(u.dest));
  if (behindRemoved) { writes.push(u); continue; }
  const parent = real(path.dirname(u.dest));
  if (inside(parent, real(KIT_ROOT))) { conflicts.push(`${u.dest} (resolves into the kit repository)`); continue; }
  if (matchesRecord(u.dest, want)) continue;
  if (lstat(u.dest)) {
    const r = old.files[u.dest];
    if (!r) { conflicts.push(`${u.dest} (exists and was not installed by this kit)`); continue; }
    if (!matchesRecord(u.dest, r) && !args.force) { conflicts.push(`${u.dest} (modified since install; --force replaces it)`); continue; }
  }
  writes.push(u);
}
if (conflicts.length) die(["Nothing was changed. Conflicts:", ...new Set(conflicts)].join("\n"));

let devinImport = old.devinKiroImport;
let newConfig = null;
if (args["disable-kiro-import"]) {
  const cfg = kiroImport();
  if (cfg.read_config_from?.kiro !== false) {
    devinImport = { previous: cfg.read_config_from?.kiro ?? null };
    newConfig = { ...cfg, read_config_from: { ...cfg.read_config_from, kiro: false } };
  }
}

for (const [dest] of removals) console.log(`remove: ${dest}`);
for (const u of writes) console.log(`${mode === "symlink" ? "link" : "write"}: ${u.dest}`);
for (const [dest] of kept) console.log(`keep (modified, no longer part of the kit): ${dest}`);
if (newConfig) console.log(`edit: ${devinConfig} (read_config_from.kiro = false)`);
console.log(`${writes.length} to write, ${removals.length} to remove, v${version()} (${mode}).`);
if (!args.apply) { console.log("Dry run. Add --apply to do it."); process.exit(0); }

const created = new Set(old.dirs);
const files = Object.fromEntries(kept);
for (const [dest, r] of removals) removeEntry(dest, r);
pruneDirs(created);
// Record progress even if a write fails, so uninstall can clean up.
for (const u of units) if (!writes.includes(u)) files[u.dest] = wanted.get(u.dest);
mkdirs(kitHome, created);
const manifest = () => ({ version: version(), mode, denyUnlisted, files, dirs: [...created].filter((d) => lstat(d)), devinKiroImport: devinImport });
try {
  for (const u of writes) {
    mkdirs(path.dirname(u.dest), created);
    const st = lstat(u.dest);
    if (st?.isDirectory()) fs.rmSync(u.dest, { recursive: true }); // only emptied directories reach here
    else if (st) fs.unlinkSync(u.dest);
    if (mode === "symlink") fs.symlinkSync(u.src, u.dest, u.dir ? (platform === "win32" ? "junction" : "dir") : "file");
    else fs.writeFileSync(u.dest, content(u));
    files[u.dest] = wanted.get(u.dest);
  }
  if (newConfig) {
    mkdirs(devinHome, created);
    fs.writeFileSync(devinConfig, JSON.stringify(newConfig, null, 2) + "\n");
  }
} catch (e) {
  writeManifest(manifest());
  die(`${e.message}${e.code === "EPERM" && mode === "symlink" ? "\nFile symlinks need extra rights on Windows; use --mode copy." : ""}`);
}
writeManifest(manifest());
console.log('Installed. In Devin Desktop, turn on "Subagents (Preview)".');
