import console from "node:console";
import process from "node:process";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";

const statuses = new Set([
  "draft", "planned", "in progress", "implemented", "superseded", "abandoned", "guide written",
]);
const columns = ["Spec", "Title", "Decision", "Status", "Key paths", "Supersedes / relationship"];
const numberLabel = (number) => String(number).padStart(3, "0");

function expandPaths(value) {
  const match = /\{([^{}]+)\}/.exec(value);
  if (!match) return [value];
  return match[1].split(",").flatMap((part) =>
    expandPaths(value.slice(0, match.index) + part + value.slice(match.index + match[0].length)),
  );
}

async function checkIndex(root) {
  const errors = [];
  const text = await readFile(path.join(root, "specs/INDEX.md"), "utf8");
  const folders = new Map();
  for (const entry of await readdir(path.join(root, "specs"), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const match = /^(\d{3})-.+/.exec(entry.name);
    if (!match || match[1] === "000") {
      errors.push(`Folder ${entry.name}: missing or invalid spec number`);
      continue;
    }
    if (folders.has(match[1])) errors.push(`Duplicate folder spec number ${match[1]}`);
    folders.set(match[1], entry.name);
  }

  let header;
  const rows = new Map();
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    if (cells[0] === "Spec") {
      header = cells;
      for (const column of columns) {
        if (!header.includes(column)) errors.push(`Missing index column: ${column}`);
      }
      continue;
    }
    const label = `INDEX.md:${index + 1}`;
    if (!header || cells.length !== header.length) {
      errors.push(`${label}: malformed table row`);
      continue;
    }
    const row = Object.fromEntries(header.map((column, i) => [column, cells[i]]));
    const number = row.Spec;
    if (!/^(?!000)\d{3}$/.test(number)) {
      errors.push(`${label}: missing or invalid spec number`);
      continue;
    }
    const report = (message) => errors.push(`${label} (${number}): ${message}`);
    if (rows.has(number)) report(`Duplicate row spec number ${number}`);
    rows.set(number, row);
    if (!folders.has(number)) report(`Spec ${number} has a row without a folder`);
    const status = (row.Status ?? "").split(";")[0].trim().toLowerCase();
    if (!statuses.has(status)) report(`Invalid status: ${row.Status ?? ""}; expected ${[...statuses].join(", ")}`);
    if (!row.Decision) report("Missing decision");
    if (process.env.CI !== undefined && /\bTODO\b/i.test(row.Decision ?? "")) report("TODO decision is not allowed in CI");
    const paths = [...(row["Key paths"] ?? "").matchAll(/`([^`]+)`/g)];
    if (!paths.length || (row["Key paths"] ?? "").replace(/`[^`]+`/g, "").replace(/[\s,]/g, "")) {
      report("Key paths must be comma-separated backtick paths");
    }
    for (const [, pattern] of paths) {
      for (const keyPath of expandPaths(pattern)) {
        const resolved = path.resolve(root, keyPath);
        const relative = path.relative(root, resolved);
        if (path.isAbsolute(keyPath) || relative === ".." || relative.startsWith(`..${path.sep}`) || /[{}]/.test(keyPath)) {
          report(`Invalid repository key path: ${keyPath}`);
          continue;
        }
        try {
          await access(resolved);
        } catch (error) {
          if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
          report(`Nonexistent key path: ${keyPath}`);
        }
      }
    }
  }
  if (!header) errors.push("Missing spec index table header");
  if (!rows.size && folders.size) errors.push("No spec rows in index");
  for (const number of folders.keys()) {
    if (!rows.has(number)) errors.push(`Spec ${number} has a folder without an index row`);
  }
  const numbers = new Set([...rows.keys(), ...folders.keys()]);
  const maximum = Math.max(0, ...[...numbers].map(Number));
  for (let number = 1; number <= maximum; number++) {
    if (!numbers.has(numberLabel(number))) errors.push(`Missing spec number ${numberLabel(number)}`);
  }
  for (const [number, row] of rows) {
    const relationship = row["Supersedes / relationship"] ?? "";
    const references = new Set();
    for (const match of relationship.matchAll(/\b(\d{3})(?:\s*[-–—]\s*(\d{3}))?\b/g)) {
      const start = Number(match[1]);
      const end = Number(match[2] ?? match[1]);
      if (end < start) errors.push(`Spec ${number}: invalid relationship range ${match[0]}`);
      for (let value = start; value <= end; value++) references.add(numberLabel(value));
    }
    for (const reference of references) {
      if (!rows.has(reference) || !folders.has(reference)) errors.push(`Spec ${number}: unknown related/superseded spec ${reference}`);
    }
  }
  return errors;
}

const root = path.resolve(process.argv[2] ?? fileURLToPath(new URL("../../", import.meta.url)));
try {
  const errors = await checkIndex(root);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Spec index is valid.");
  }
} catch (error) {
  console.error(`Cannot check spec index: ${error.message}`);
  process.exitCode = 1;
}
