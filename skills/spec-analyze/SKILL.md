---
name: spec-analyze
description: Read-only consistency check of spec, plan and tasks before any tests or code are written. Use after planning; never to edit them.
---

# Analyze

Input: the feature branch (the current git branch).

Output: a findings report. No file is created or changed. Work only from the files themselves, not from anyone's summary of them.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `specs/<branch>/spec.md`, `plan.md`, `tasks.md`, and any `data-model.md` and `contracts/`. All three of `spec.md`, `plan.md` and `tasks.md` are analyzed together, whatever path you were given. If one is missing, end with `STATUS: BLOCKED` (or stop and say so); never report on the spec alone.
2. Read the root `AGENTS.md` and the scoped `AGENTS.md` for each affected area, including `Test conventions`. Run the `spec-archeology` skill for the affected areas.
3. Run these checks. Build each result from the files; do not trust a table that claims a result.
   - **Complete:** no `[NEEDS CLARIFICATION]` marker and no unfilled template placeholder (`<...>`) in any file.
   - **Traceability:** build the matrix requirement → plan coverage row → test target → task. Every functional requirement has all three links; every success criterion has a completion check; every task serves a requirement and cites a test target; every test target maps to a requirement.
   - **Scope:** nothing in the plan or tasks goes beyond the Intent's scope or touches its non-scope; every plan item and task traces to a requirement.
   - **Consistency:** the same names for the same things across spec, plan, contracts and tasks; contracts agree with the data model and requirements; each edge case is covered by a requirement or a test target; no contradiction with related specs' contracts, and any contract replaced is named.
   - **Satisfiable (spec):** for every requirement and success criterion, work out how it would be checked, then test that check against the other requirements, the repository's rules, and this feature's own spec, plan and tasks. Look for: a rule that forbids something the feature's own documents necessarily contain (a requirement that a name appear "nowhere" or "only in" some place, when the spec, plan and tasks must mention it, and completed specs are history that is never edited); two requirements that cannot both hold; a requirement that contradicts Out of scope or a rule in `AGENTS.md`; a check with no stated place to look or no way to run it. A requirement that cannot be met, or whose check would fail on the feature's own documents, is a Blocker owned by `spec`.
   - **Rules:** list the required rows yourself, from the invariants and `Plan requirements` in the relevant `AGENTS.md` files, then compare with the Rules Check table: a row for each, evidence that exists, and every waiver having a reason and a recorded user approval.
   - **Tasks:** dependencies are valid (none on a later task, no cycle); tasks marked parallel do not share a file; every file a task touches is listed in Affected files; files to modify exist in the repository and files to create did not exist before this feature (a file this branch added, per `git log` or `git status`, is not a finding). Outdated counts or "New" labels that would not change what gets built are Warnings.
   - **Testability:** every requirement is testable, every success criterion measurable, every test target specific about the behavior it verifies.
   - **Test-ready:** go through every test target as the test writer, who may use only the spec, plan, contracts and `Test conventions`. For each, name: the public interface or component it is tested through; the input or starting state; the observable expected result, including failure and empty cases; the test level and location; and what is mocked. Cite the `file:line` that defines each interface name, in the plan, a contract or existing code, and search for it rather than infer it: a name that appears only in your own table is undefined. Any question you would have to ask to write the test is a Blocker owned by `plan`, `tasks`, `contract` or `spec`.
   - **Ownership:** no `T` task creates or edits a test or test support file or installs a dependency; installs are under Human steps and test support work under Tests prerequisites. Each new dependency has its vetting recorded and the user's approval. A violation is a Blocker.
   - **Plan against code:** spot-check that what the plan assumes about existing code (modules, interfaces, names) matches the code.
4. Classify each finding:
   - **Blocker:** work cannot proceed safely: a missing link in the matrix, a remaining marker or placeholder, an unapproved waiver, a contradiction, a scope violation, a task outside Affected files.
   - **Warning:** worth fixing but not blocking: vague wording, thin evidence, minor inconsistency.
     For each finding give: an ID, the severity, the file and section, what is wrong, who owns the fix (`plan`, `tasks`, `contract` or `spec`), and a suggested fix. A `spec` finding means the spec itself is wrong or incomplete.
5. Write the report in this order, and nothing else:
   - `Result: PASS` (no Blockers) or `Result: FAIL (n Blockers)`
   - Blockers, then Warnings
   - Verified: first `Files read:` with every file path; then each check you ran and what you examined, the traceability matrix, and the Test-ready table (one row per test target)
   - Not checked: anything you could not check, and why
6. Report at most twenty findings, merging duplicates and ranking by severity. Report only what you checked, and never suggest rewording that does not change meaning.
