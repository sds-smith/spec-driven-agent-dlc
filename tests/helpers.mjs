import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { KIT_ROOT } from "../scripts/lib.mjs";

export function tmp(t, prefix = "sdd-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return fs.realpathSync(dir);
}
export const node = (script, args, opts = {}) =>
  spawnSync(process.execPath, [script, ...args], { encoding: "utf8", ...opts });
// A private copy of the kit, so tests can change sources.
export function kitCopy(t) {
  const dir = tmp(t, "kit-");
  for (const e of ["VERSION", "permissions.json", "agents", "skills", "dist", "templates", "scripts"])
    fs.cpSync(path.join(KIT_ROOT, e), path.join(dir, e), { recursive: true });
  return dir;
}
export const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
export const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
export const files = (dir) =>
  !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => !e.isDirectory())
    .map((e) => path.relative(dir, path.join(e.parentPath ?? e.path, e.name)))
    .sort();
