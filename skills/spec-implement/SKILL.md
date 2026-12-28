---
name: spec-implement
description: Implement a feature's tasks in order until its tests pass, then verify and update the spec index. Use only after tests are committed and the user has asked for implementation or continued past the tests gate.
---

# Implement

Input: the feature branch (the current git branch), and when the caller supplies them: answers to earlier questions and review findings to resolve.

Output: application code, checked-off tasks in `tasks.md`, and the INDEX row for the spec. Tests are never changed.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `spec.md`, `plan.md`, `tasks.md` and `contracts/` under `specs/<branch>/`. Stop if any is missing, a clarification marker remains, or a test target has no test (search for its full `<nnn>-TT-nn` ID).
2. Read the `Verification` section of the root `AGENTS.md`, and of the scoped `AGENTS.md` for each affected area, and the rules in those files.
3. Run the new tests and the relevant existing tests. The new tests should fail for the reasons the tests stage reported; if the baseline differs, stop and report it.
4. Work through the tasks in order, respecting dependencies; tasks marked parallel may run in any order. For each task:
   - Change only what the task describes, in files listed in the plan's Affected files.
   - Run the tests it makes pass. Check it off (`- [x]`) only when they pass.
   - If it needs a file the plan does not list, or a decision the plan does not settle, stop and ask (a decision) or report a plan gap.
5. Never edit, skip, loosen or delete a test. If a test looks wrong or contradicts the plan, stop and report it with the test ID and the reason; do not work around it. If you think a test is missing, list it under suggested tests instead of writing it.
6. Add nothing beyond the tasks: no extra features, refactors, dependencies or cleanups. A new dependency is allowed only if the plan lists it.
7. When review findings were supplied, resolve only those findings and then repeat steps 8 and 9.
8. Run everything the `Verification` sections list, and the test suites. Fix failures within scope. A failure that was already in the baseline is reported, not fixed.
9. Check each Completion check in `tasks.md`. Then update the spec's row in `specs/INDEX.md`: status `Implemented`, `Decision` as one sentence, `Key paths` covering every changed source area, from `git diff --name-only` against the base branch plus untracked files in `git status` (backticked, existing paths only), `Supersedes` from the plan's replaced contracts or `-`. Run `node scripts/spec/check-index.mjs`.
10. Do not commit, push or open a pull request. Report the tasks completed, files changed, verification results, any deviation from the plan, and suggested tests.
