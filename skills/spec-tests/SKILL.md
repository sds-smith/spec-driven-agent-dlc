---
name: spec-tests
description: Write failing tests for a feature's test targets before any implementation exists. Use after analysis passes; not to change application code.
---

# Tests

Input: the feature branch (the current git branch).

Output: new or updated test files, and a report. No application code is written.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `specs/<branch>/spec.md` (acceptance scenarios, edge cases), `plan.md` and `contracts/`, and the `Test targets` in `tasks.md`. If any of these is missing, or a test target is too vague to test, stop and say which.
2. Read the `Test conventions` section of the root `AGENTS.md`, and of the scoped `AGENTS.md` for each affected area: where tests live, naming, fixtures, what must be mocked, and how to run them. Read nearby existing tests and reuse their helpers and style.
3. Run the existing suite first and record the baseline. Tell this feature's own failures from others: a failure in a test file that this branch added or changed (`git log`, `git diff`, `git status`), or that carries one of its target IDs, is expected, so a rerun after the tests were committed proceeds. Any other failure: stop and report the test names.
   - **Feasibility:** for every module a target exercises, check that the test runner can load it (an existing test already imports it, or write a minimal import test and run it). Fixing the loader, helpers, fixtures or runner setup is yours: they are test support files. A fix needed in application code or an uninstalled dependency is not: stop and say what a human or the plan must do. Never import a dependency that is not installed.
4. For each test target, write the test or tests at the stated level:
   - Verify behavior through the public interface or contract named in the spec and plan, never through internals you expect the implementation to have.
   - Put the target ID (`<nnn>-TT-nn`, the branch's numeric prefix plus the target ID from `tasks.md`) in the test's name or title, following the repo's naming rules, so it can be found by search without colliding with another feature's reused `TT-nn` numbers.
   - Cover the acceptance scenarios and edge cases the target refers to, including failure and empty states.
   - Mock external I/O as the conventions require.
   - Before constructing props or fixtures for an existing module (a hook, a view, a helper), read that module's actual current return shape or signature rather than trusting a paraphrase in the plan or a shape reused from an older spec; the source file is the single source of truth and the plan can go stale.
   - Keep tests cheap. Never compute accessible names or walk a whole large DOM: avoid role queries with a name filter, `debug` or pretty-print helpers, and snapshots of big trees, on component libraries with deep markup. Prefer text, label or test-ID queries scoped to the element (`within`), or direct text checks. When a role-and-name query is unavoidable, use `exact: true` and confirm the name does not also match another element on the same screen (an accessible name that is a substring of another, such as a heading whose text is also part of a button's label).
5. If the spec changes behavior that an existing test asserts, update that test now and list it in the report; grep the existing suite for every assertion on the old value (label, heading, name), not only the test you expected to touch, since substring matching can hide a stale assertion that still happens to pass. The implementation stage may not edit tests.
6. Prove the tests can pass. You may not write application code, so prove every harness capability they rely on (DOM environment, user events reaching handlers, module mocks, async timers) with a temporary check against a stub defined inside the test file, then remove it. A helper that imports a UI library before the DOM exists, or an event that never reaches its handler, is your defect.
7. Run each new or changed test file on its own, then the suite, always with the memory cap and timeout that `Test conventions` gives (if it gives none, use `NODE_OPTIONS=--max-old-space-size=1536` or the runtime's equivalent, with `timeout 300`, and ask for the capped command to be added). A run that is killed, times out or throws a size or memory error (`RangeError`, out of memory) is a defect in the test: simplify it and rerun; never rerun it unchanged. A load-time or environment error means the tests never ran: fix it; do not report it as a blocked target. Each must fail, and for the right reason: the behavior or interface named in the plan is missing. A failure from a typo, a wrong fixture, a missing dependency or the environment is a defect in the test; fix it and rerun. A test that passes before any implementation is a finding: either the behavior already exists or the test is too weak; say which.
8. Before reporting `DONE`, run the formatter and linter the `Verification` section names (or the root config if it gives none) against every file you wrote or changed, and fix what they flag. A test stage that leaves unformatted or unlinted files for the implementer or CI to discover is a defect in this stage, not a later one.
9. When a target's assertion checks an architectural invariant that does not vary by feature (for example, "this layer must not call `fetch` or own a timer"), say so in the report and suggest it become a lint rule or a repo-wide static check instead of a bespoke test scoped to today's files; a test written to a fixed file list rots as the codebase grows.
10. Report one row per test target: the tests written (file and name), the result and the reason, the baseline, and the command that runs a single test file. A failure proves only the assertions up to the first one that failed; say so. List existing tests you updated, any target you could not cover, and why.
