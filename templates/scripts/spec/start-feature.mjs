#!/usr/bin/env node
import console from "node:console";
import process from "node:process";
import { execFileSync } from "node:child_process";

const run = (c, a) => execFileSync(c, a, { encoding: "utf8" }).trim();
const fail = (m) => {
  console.error(m);
  process.exit(1);
};
const slug = process.argv[2] ?? "";

if (!/^[a-z0-9]+(-[a-z0-9]+){0,3}$/.test(slug))
  fail("Short name must be 1-4 lowercase hyphenated words.");

const cur = run("git", ["branch", "--show-current"]);

if (/^\d{3}-/.test(cur)) fail(`Already on feature branch ${cur}.`);

if (run("git", ["status", "--porcelain"]))
  fail("Working tree is dirty; commit or stash first.");

const n = run("node", ["scripts/spec/next-spec-number.mjs"]);

if (!/^\d{3}$/.test(n)) fail(`Unexpected spec number: ${n}`);

const branch = `${n}-${slug}`;

run("git", ["switch", "-c", branch]);
console.log(branch);
