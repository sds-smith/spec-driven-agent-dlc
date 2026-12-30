---
name: spec-plan
description: Turn a clarified spec into plan.md and tasks.md, in two passes, with any contracts the plan needs. Use after clarify; not for a spec that still has open questions.
---

# Plan and tasks

Input:

- the feature branch: the current git branch
- when the caller supplies them: approvals or answers to questions asked earlier, and findings from an analysis that must be resolved

Output, all under `specs/<branch>/`: `plan.md`, `tasks.md`, and `data-model.md` and `contracts/` only when the feature needs them. Do not create `research.md`, `quickstart.md` or `checklists/`, and do not change `spec.md`.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `specs/<branch>/spec.md`. If any `[NEEDS CLARIFICATION]` marker remains, stop: the spec is not clarified.
2. If `plan.md` or `tasks.md` already exist, you are revising: resolve the supplied findings and change only what they require.
3. Run the `spec-archeology` skill for the affected areas. Read the root `AGENTS.md` and the scoped `AGENTS.md` for each affected area, including their `Plan requirements` sections.
4. **Rules Check (gate).** Before writing the plan, complete the Rules Check table from `references/plan-template.md`: one row per invariant and per plan requirement, with status and evidence. A rule you cannot meet is a waiver; do not plan around it silently. Ask for approval of each waiver, with the reason, and record only approved ones.
5. **Decisions.** Resolve technical choices by reading code and prior specs. Record each in plan.md's Decisions section: the choice, the alternatives rejected, and why. If a choice is unsettled and cannot be decided from the evidence, ask the user, offering options with a recommendation. Do not create a separate research file.
6. **Pass 1, plan.md**, from `references/plan-template.md`. Fill every section; write `none` where a section does not apply:
   - **Summary** and **Technical context**: only what differs from `AGENTS.md`.
   - **Decisions**: each choice, the alternatives rejected, and why.
   - **Affected files**: every file the work creates or changes, each with the requirements it serves. Tasks may touch only these files.
   - **Interfaces**: every module under test gets its public names written down in `contracts/` or plan.md: function or component names, arguments or props, return values and errors. A test writer may not have to invent one. When the module already exists (a hook, a helper, a view), name the file that defines its current return shape or signature and treat that as the source of truth; do not just restate a prior spec's description of it; a paraphrase goes stale the moment the module changes and the next stage would otherwise have no reason to doubt it.
   - **Dependencies**: for each new one, record name, version, last publish date, known advisories and how you checked (the package manager's info and audit commands). Say "unverified" rather than guess. Every new dependency is a question for the user, and installing it is a human step.
   - **Ownership**: the tests stage owns test and test support files (loaders, helpers, fixtures, runner setup); a human owns installs and other environment changes; only the rest is implementation.
   - **Counts and states**: never hard-code test counts ("no existing test regresses" instead). "New" and "modify" describe the repository before this feature started.
   - **Data model**: inline, or in `data-model.md` only if large.
   - **Contracts**: each interface added or changed, in `contracts/`. If a contract of an earlier spec changes, write the new contract here and name the one it replaces; do not edit earlier specs.
   - **Requirement coverage**: one row per functional requirement, with where the plan addresses it and the test level that verifies it. No requirement may be missing.
   - **Risks and open items.**
     Then re-run the Rules Check against the finished design.
7. **Pass 2, tasks.md**, from `references/tasks-template.md`, derived from the plan only:
   - **Human steps** and **Tests prerequisites**: installs go in the first; loader, helper and fixture work in the second. Neither is a `T` task.
     - If an affected area has no automated test runner (none declared in its manifests and no working command in `Test conventions`), list under **Human steps** installing one suited to the stack (a question for the user, like any new dependency) and adding its capped commands to `Test conventions`, and under **Tests prerequisites** its configuration.
   - **Test targets**: one row per test needed, IDed `<nnn>-TT-01`... with this branch's numeric prefix (plain `TT-01` is reused by every feature and is not searchable on its own), taken from the plan's Requirement coverage table: the requirement, the test level, and the behavior to verify. The tests stage reads this. Tests are not tasks.
   - **Tasks**: numbered (`T001`...). Each names the files it changes (all listed in the plan's Affected files), the requirements it satisfies, the test targets it makes pass, and its dependencies. Mark tasks that can run in parallel. Order: interfaces and contracts, then core logic, then user-facing layers, then integration. Group by user scenario when the spec has several priorities, otherwise by layer.
   - **Completion checks**: one row per success criterion in the spec, with how it is verified.
8. Self-check. First, for every test target, confirm a test writer needs to ask nothing: the plan or contracts name the interface or component under test, the starting state, the expected result including failure and empty cases, and `Test conventions` supports the level and mocks. Settle gaps now, asking the user if the files cannot. Then: every requirement maps to a coverage row, a test target and a task; every task serves a requirement and cites a test target; every file a task touches is in Affected files; no task touches a file the plan does not name; no template placeholder remains; the Rules Check has no unapproved waiver. Keep plan.md short enough to read in one pass, and restate nothing from the spec.
9. Report what was created and any approved waivers.
10. Exit check: list `specs/<branch>/`. Both `plan.md` and `tasks.md` must exist, and `OUTPUT` must list both. A plan without tasks is not finished; do not report DONE after pass 1.
