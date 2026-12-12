#!/usr/bin/env node
// Validates the kit's agents against permissions.json.
import path from "node:path";
import fs from "node:fs";
import { KIT_ROOT, agentNames, parseAgent, readJson, walk } from "./lib.mjs";

const problems = [];
const fail = (m) => problems.push(m);
const overlay = readJson(path.join(KIT_ROOT, "permissions.json"));
const agents = agentNames();
const isStrings = (v) => Array.isArray(v) && v.every((s) => typeof s === "string");
const descriptions = new Set();

for (const name of agents) {
  const { meta } = parseAgent(path.join(KIT_ROOT, "agents", `${name}.md`));
  if (meta.name !== name) fail(`${name}.md: frontmatter name "${meta.name}" does not match filename`);
  if (descriptions.has(meta.description)) fail(`${name}.md: description is not unique`);
  descriptions.add(meta.description);
  for (const k of ["write", "shell"])
    if (!overlay[name] || !(k in overlay[name])) fail(`${name}: "${k}" must be explicit in permissions.json`);
}
for (const [key, entry] of Object.entries(overlay)) {
  if (key !== "*" && !agents.includes(key)) fail(`permissions.json: "${key}" has no agent file`);
  for (const [k, v] of Object.entries(entry)) {
    if (k === "deny") {
      for (const [dk, dv] of Object.entries(v))
        if (!["read", "write", "shell", "capabilities"].includes(dk) || !isStrings(dv)) fail(`${key}.deny.${dk}: invalid`);
    } else if (!["write", "shell"].includes(k) || !isStrings(v)) fail(`${key}.${k}: invalid`);
  }
}
const star = overlay["*"]?.deny ?? {};
if (!star.capabilities?.includes("subagent")) fail(`"*".deny.capabilities must include "subagent"`);
if (!star.read?.some((g) => g.includes(".env"))) fail(`"*".deny.read must cover .env files`);
for (const f of walk(path.join(KIT_ROOT, "dist")))
  if (/max-nesting/.test(fs.readFileSync(f, "utf8"))) fail(`${f}: must not set max-nesting`);

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`ok: ${agents.length} agents, overlay consistent`);
