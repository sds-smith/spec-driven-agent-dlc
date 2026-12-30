#!/usr/bin/env node
// Reports whether each stack in a repository declares an automated test runner.
//   test-runner.mjs [repo]      exit 0: all do; 2: one is missing or no stack is recognized
// Reads manifests only. It does not install anything or prove that the runner works.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { posix } from "./lib.mjs";

const SKIP = new Set(["node_modules", "venv", "env", "dist", "build", "target", "vendor", "bin", "obj", "coverage"]);

function sources(repo, dir = repo) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    const rel = posix(path.relative(repo, full));
    // scripts/spec holds the kit's own test, which says nothing about the repo.
    if (e.isDirectory()) return e.name.startsWith(".") || SKIP.has(e.name) || rel === "scripts/spec" ? [] : sources(repo, full);
    return e.isFile() ? [rel] : [];
  });
}

export function checkTestRunners(repo) {
  const all = sources(repo);
  const named = (re) => all.filter((f) => re.test(path.posix.basename(f)));
  const read = (f) => fs.readFileSync(path.join(repo, f), "utf8");
  const text = (files) => files.map(read).join("\n").replace(/^\s*#.*$/gm, "");
  const stacks = [];
  const add = (stack, manifests, covered, recommend) => {
    if (manifests.length) stacks.push({ stack, manifests, covered, recommend });
  };

  // Node
  const packages = named(/^package\.json$/);
  const deps = new Set();
  const commands = [];
  let reactMajor;
  for (const f of packages) {
    let json;
    try { json = JSON.parse(read(f)); } catch { continue; }
    for (const k of Object.keys({ ...json.dependencies, ...json.devDependencies })) deps.add(k);
    commands.push(...Object.values(json.scripts ?? {}));
    const react = json.dependencies?.react ?? json.devDependencies?.react ?? json.peerDependencies?.react;
    reactMajor ??= Number(/\d+/.exec(react)?.[0]) || undefined;
  }
  // node:test needs no manifest: test files that import it are proof enough.
  const builtIn = named(/(\.(test|spec)\.[cm]?[jt]s|^test.*\.[cm]?js)$/).filter((f) => /["']node:test["']/.test(read(f)));
  const has = (...names) => names.some((n) => deps.has(n));
  const nodeCovered =
    builtIn.length > 0 ||
    has("vitest", "jest", "mocha", "ava", "tap", "jasmine", "karma", "@playwright/test", "cypress") ||
    commands.some((c) => /\bnode\b[^&|;]*\s--test\b|\b(bun|deno|ng|react-scripts) test\b|\b(vitest|jest|mocha)\b/.test(c));
  const lock = (name) => all.some((f) => path.posix.basename(f) === name);
  const install = lock("pnpm-lock.yaml") ? "pnpm add -D" : lock("yarn.lock") ? "yarn add -D"
    : lock("bun.lock") || lock("bun.lockb") ? "bun add -d" : "npm install -D";
  const node = (runner, why, ...pkgs) => `${runner} (${why}): \`${install} ${pkgs.join(" ")}\`, then add a "test" script`;
  // Testing Library 13 and later need React 18.
  const testingLibrary = (major) => (major < 18 ? ["@testing-library/react@12"] : ["@testing-library/react", "@testing-library/dom"]);
  const spfx = [...deps].some((d) => d.startsWith("@microsoft/sp-"));
  const bundled = has("react") && has("webpack", "babel-loader", "@babel/core") && !has("vite", "next");
  const spfxAdvice = () =>
    `Jest with Testing Library (SPFx project): a Heft-based project (SPFx 1.22 or later) may already run Jest through \`heft test\`, so try that first; ` +
    `otherwise \`${install} jest @types/jest ${testingLibrary(reactMajor ?? 17).join(" ")}\` and configure Jest for your toolchain (Heft or gulp)`;
  const webpackAdvice = () =>
    node("Jest with babel-jest and Testing Library", "React built with Webpack or Babel",
      "jest", "babel-jest", "jest-environment-jsdom", "@babel/preset-env", "@babel/preset-react",
      ...(has("typescript") ? ["@babel/preset-typescript", "@types/jest"] : []), ...testingLibrary(reactMajor)) +
    '; set testEnvironment to "jsdom" and map style and asset imports with moduleNameMapper';
  add("Node", packages.length ? packages : builtIn, nodeCovered,
    spfx ? spfxAdvice()
    : has("expo") ? node("Jest with jest-expo", "Expo project", "jest", "jest-expo")
    : has("react-native") ? node("Jest", "React Native's default", "jest")
    : has("@angular/core") ? node("Vitest", "run through `ng test`", "vitest", "jsdom")
    : bundled ? webpackAdvice()
    : has("react") ? node("Vitest with Testing Library", "React project", "vitest", "jsdom", "@testing-library/react", "@testing-library/dom")
    : has("vite", "vue", "svelte", "next") ? node("Vitest", "fits a Vite or web framework build", "vitest")
    : has("typescript") ? node("Vitest", "runs TypeScript without a build step", "vitest")
    : 'the built-in node:test runner (nothing to install): add "test": "node --test" to the package.json scripts');

  // Python
  const python = named(/^(pyproject\.toml|requirements.*\.txt|setup\.(py|cfg)|Pipfile|tox\.ini|pytest\.ini)$/);
  const pythonText = text(python);
  const pythonCovered =
    /\bpytest\b/.test(pythonText) || named(/^(pytest\.ini|conftest\.py)$/).length > 0 ||
    named(/^(test_.*|.*_test|tests)\.py$/).some((f) => /\b(unittest|django\.test)\b/.test(read(f)));
  add("Python", python, pythonCovered,
    /\bdjango\b/i.test(pythonText)
      ? "pytest with pytest-django (Django project): add `pytest` and `pytest-django` to the dev dependencies"
      : "pytest: add `pytest` to the dev dependencies");

  // Other ecosystems that need a runner added
  const declared = (stack, manifestRe, runnerRe, recommend) => {
    const manifests = named(manifestRe);
    add(stack, manifests, runnerRe.test(text(manifests)), recommend);
  };
  declared("JVM", /^(pom\.xml|build\.gradle(\.kts)?|libs\.versions\.toml)$/, /junit|testng|kotest|spock|-starter-test/i,
    "JUnit 5: add `org.junit.jupiter:junit-jupiter` as a test dependency");
  declared(".NET", /\.(cs|fs|vb)proj$/, /xunit|nunit|mstest|Microsoft\.NET\.Test\.Sdk/i,
    "xUnit: create a test project with `dotnet new xunit`");
  declared("Ruby", /^Gemfile$/, /\b(rspec|rspec-rails|minitest|rails|test-unit)\b/,
    "RSpec: `bundle add rspec --group test`");
  declared("PHP", /^composer\.json$/, /phpunit|pestphp/, "PHPUnit: `composer require --dev phpunit/phpunit`");
  declared("Dart", /^pubspec\.yaml$/, /^\s+(test|flutter_test):/m,
    "`flutter_test` for Flutter, otherwise `test`: add it under dev_dependencies");
  declared("C/C++", /^(CMakeLists\.txt|meson\.build)$/, /enable_testing|add_test|include\(CTest\)|gtest|catch2|\btest\(/i,
    "GoogleTest run through CTest: add `enable_testing()` and `add_test()`");

  // Toolchains that ship with a runner
  for (const [stack, re] of [["Go", /^go\.mod$/], ["Rust", /^Cargo\.toml$/], ["Deno", /^deno\.jsonc?$/],
    ["Elixir", /^mix\.exs$/], ["Swift", /^Package\.swift$/]]) add(stack, named(re), true);

  // With no build manifest, go by the source files.
  if (!stacks.length) {
    add("Static site", named(/\.html?$/), false,
      "Playwright for browser tests: `npm init playwright@latest` (this adds a package.json)");
    add("Shell", named(/\.(sh|bash)$/), named(/\.bats$/).length > 0, "Bats: install `bats-core` with your package manager");
  }

  return stacks;
}

// The alert to show, or null when every recognized stack has a runner.
export function testRunnerWarning(repo) {
  const stacks = checkTestRunners(repo);
  const missing = stacks.filter((s) => !s.covered);
  if (stacks.length && !missing.length) return null;
  const lines = stacks.length
    ? missing.flatMap((s) => [`  ${s.stack} (${s.manifests.join(", ")})`, `    Recommended: ${s.recommend}`])
    : ["  No supported stack was recognized.", "    Recommended: the standard runner for the language you will use."];
  return [
    "WARNING: no automated test runner found. The lifecycle's tests stage needs one, so a feature cannot be implemented without it.",
    ...lines,
    "  If a runner is already set up in a way this check cannot see, name its command under Test conventions in AGENTS.md.",
  ].join("\n");
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const warning = testRunnerWarning(path.resolve(process.argv[2] ?? "."));
  console.log(warning ?? "Test runner found.");
  process.exitCode = warning ? 2 : 0;
}
