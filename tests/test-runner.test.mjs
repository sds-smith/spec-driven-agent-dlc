import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { tmp, node, write } from "./helpers.mjs";
import { KIT_ROOT } from "../scripts/lib.mjs";

const script = path.join(KIT_ROOT, "scripts/test-runner.mjs");
function check(t, tree) {
  const repo = tmp(t, "repo-");
  for (const [rel, content] of Object.entries(tree))
    write(path.join(repo, rel), typeof content === "string" ? content : JSON.stringify(content));
  return node(script, [repo]);
}

test("recommends a runner that fits the stack", (t) => {
  const cases = [
    [{ "package.json": {} }, /node:test/],
    [{ "package.json": { dependencies: { react: "1" } }, "pnpm-lock.yaml": "" }, /Vitest with Testing Library.*pnpm add -D/],
    [{ "package.json": { dependencies: { expo: "1", react: "1" } } }, /jest-expo/],
    [{ "package.json": { dependencies: { react: "^18.2.0" }, devDependencies: { webpack: "5", "babel-loader": "9" } } }, /babel-jest[^\n]*@testing-library\/dom[^\n]*moduleNameMapper/],
    [{ "package.json": { dependencies: { react: "17.0.2" }, devDependencies: { "@babel/core": "7", typescript: "5" } } }, /preset-typescript[^\n]*@testing-library\/react@12/],
    [{ "package.json": { dependencies: { react: "17.0.1", "@microsoft/sp-webpart-base": "1.22.1" }, devDependencies: { "@babel/core": "7" } } }, /SPFx project[^\n]*heft test[^\n]*@testing-library\/react@12/],
    [{ "package.json": { dependencies: { react: "18" }, devDependencies: { vite: "6", "@babel/core": "7" } } }, /Vitest with Testing Library/],
    [{ "pyproject.toml": 'dependencies = ["django"]' }, /pytest-django/],
    [{ "api/requirements.txt": "flask\n# pytest later\n" }, /Python \(api\/requirements\.txt\)\n.*pytest/],
    [{ "pom.xml": "<project/>" }, /JUnit 5/],
    [{ "public/index.html": "<p>" }, /Static site[\s\S]*Playwright/],
    [{ "run.sh": "" }, /Bats/],
    [{ "README.md": "" }, /No supported stack/],
  ];
  for (const [tree, expected] of cases) {
    const r = check(t, tree);
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stdout, expected);
  }
});

test("accepts declared and built-in runners", (t) => {
  const trees = [
    { "package.json": { devDependencies: { vitest: "1" } } },
    { "package.json": { scripts: { test: "node --import tsx --test" } } },
    { "package.json": {}, "web/package.json": { devDependencies: { jest: "1" } } },
    { "requirements-dev.txt": "pytest==8\n" },
    { "pyproject.toml": "", "tests/test_a.py": "import unittest\n" },
    { "go.mod": "module x" },
    { "tests/a.test.mjs": 'import test from "node:test";\n' },
  ];
  for (const tree of trees) {
    const r = check(t, tree);
    assert.equal(r.status, 0, `${JSON.stringify(tree)}\n${r.stdout}`);
  }
});

test("reports only the stack that lacks a runner", (t) => {
  const r = check(t, { "go.mod": "module x", "web/package.json": {}, "node_modules/a/package.json": { devDependencies: { jest: "1" } } });
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Node \(web\/package\.json\)/);
  assert.doesNotMatch(r.stdout, /Go \(/);
});
