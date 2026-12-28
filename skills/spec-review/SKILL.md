---
name: spec-review
description: Independent read-only review of a feature's changes against its spec, plan, tests and the repo's rules, plus a code-quality review of the diff. Use after implementation; never to fix what it finds.
---

# Review

Input: the feature branch (the current git branch). When the caller supplies them: the base ref to diff against (default `origin/main`) and the commit where the tests were last committed (the tests checkpoint).

Output: a findings report. No file is created or changed. Work from the diff and by running the checks yourself; ignore any summary from whoever implemented the change.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `spec.md`, `plan.md`, `tasks.md` and `contracts/` under `specs/<branch>/`, and the spec's row in `specs/INDEX.md`. Stop if one is missing or the diff against the base is empty.
2. Read the root `AGENTS.md` and the scoped `AGENTS.md` for each changed area: the invariants, and the `Review checks` and `Verification` sections. Run the `spec-archeology` skill for the affected areas.
3. Take the change from `git diff <base>...HEAD`, plus any uncommitted changes.
4. Run these checks:
   - **Requirements:** every functional requirement has implementing code and a test; build the matrix requirement → code (file:line) → test (by `<nnn>-TT-nn` ID, not the bare `TT-nn` suffix, which other features reuse). Every acceptance scenario is covered.
   - **Plan adherence:** the changed files match the plan's Affected files, with no extra files and no planned file missing; dependency and lockfile changes match the plan's new dependencies; no unplanned refactor or feature.
   - **Tasks:** every task is checked, and a sample of checked tasks is actually done.
   - **Test integrity:** if a tests checkpoint was supplied, diff the test locations against it; any change is a Blocker unless the report explains it. There may be several `tests: <branch>` commits (amendments): the checkpoint is the latest; also read how test files changed between the first and latest, and treat a loosened assertion there as a Blocker. Look for skipped, disabled, loosened or deleted tests. If no checkpoint was supplied, say integrity could not be verified.
   - **Contracts:** contract documents match the implemented interfaces and their tests, and changed contracts match the plan.
   - **Scope:** nothing in the diff touches the spec's out-of-scope items.
   - **Rules:** every invariant and every item under `Review checks`, each with evidence.
   - **Hygiene:** no generated output, caches or secrets in the diff; no debug leftovers or new TODOs.
   - **Index:** the INDEX row is `Implemented`, its key paths match the diff, and `node scripts/spec/check-index.mjs` passes.
   - **Verification:** run everything the `Verification` sections list, and the test suites, and report the results. Do not rely on a reported pass.
   - **Completion checks:** each one in `tasks.md` is satisfied, with evidence.
5. **Review the code in the diff** as a skeptical senior engineer would. Read the changed code with enough surrounding context to judge it, and compare it with how neighboring code does the same thing. Review the tests in the diff too. Skip anything the linters and formatters already enforce; the verification step has run them.
   - **Correctness:** logic errors, unhandled edge cases and error paths, wrong assumptions about inputs, off-by-one and ordering mistakes, race conditions, resources that are not released.
   - **Security:** unvalidated input at boundaries, injection, secrets or credentials in code or logs, unsafe defaults.
   - **DRY:** logic duplicated within the diff, or code that reimplements something that already exists (name the existing function or module).
   - **YAGNI:** speculative abstractions, unused parameters, options or hooks for needs the spec does not state, dead or commented-out code.
   - **Separation of concerns:** presentation, I/O, state and business logic mixed in one unit; a unit with more than one reason to change; layer boundaries from `AGENTS.md` crossed.
   - **Simplicity and readability:** needless complexity or nesting, unclear names, comments that restate the code instead of explaining why, a simpler way to get the same result.
   - **Consistency:** divergence from the patterns, naming and structure of neighboring code without a reason.
   - **Resource use:** unbounded loops, memory or work that scales badly, against the constraints stated in `AGENTS.md`.
   - **Tests:** assertions that cannot fail, over-mocking that hides the behavior, tests coupled to implementation details, duplicated setup, missing failure cases.
     For each finding cite the lines, name the principle, and state the concrete cost or the simpler alternative. Do not report vague preferences ("could be cleaner"). Do not ask for changes to code the diff did not touch. Report at most ten quality findings, the most impactful first.
6. Classify each finding. A **Blocker** means the change must not merge: a missing requirement, a failing check, a violated invariant or `Review checks` item, a scope violation, an altered test, or a code defect (incorrect behavior, a security flaw, data loss, a leaked resource). A **Warning** is worth fixing but does not block: principle violations such as DRY, YAGNI, separation of concerns, readability, consistency and test quality, unless one violates a documented invariant or will plainly cause defects. For each give an ID, severity, category (`requirement`, `plan`, `tests`, `rules`, `quality` and so on), file and line, what is wrong, who owns the fix (`implementation`, `tests`, `plan` or `spec`), and a suggested fix.
7. Write the report in this order: `Result: PASS` or `Result: FAIL (n Blockers)`; Blockers; Warnings; Verified (each check and what you examined, with the matrix); Not checked (and why). Report at most twenty findings in total, merged and ranked, and only what you checked.
8. Report at most twenty findings, merged and ranked. Report only what you checked.
