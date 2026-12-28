---
name: spec-orchestrate
description: Run the spec lifecycle stages in order for a feature branch by starting each stage's agent. Use only after spec-discovery has a confirmed intent brief, or when the user asks to run or resume the lifecycle.
---

# Orchestrate

Input: the feature branch and the confirmed intent brief. When invoked without a brief (resuming), read the branch with `git branch --show-current` and start at the first stage that is not complete; see Resuming.

Delegate every stage to its agent. Do not do a stage's work yourself, and do not summarize or editorialize in a stage prompt.

## Tests are not yours to edit

Never open or modify a test file yourself, not even a one-line locator, fixture or formatting fix, and not even when fixing it feels faster than a round trip. If `spec-implementer` (or any agent) reports that a test is wrong, contradictory, or fails for the wrong reason, the next action is always to dispatch `spec-test-writer` with `FINDINGS:` describing the defect, exactly as in "Amending tests after Gate 2" below, even before Gate 2 has been reached. Patching it yourself and asking forgiveness later is the failure mode this rule exists to prevent.

## Verification is the stage's job, not yours

`spec-implementer` and `spec-reviewer` already run the full test, lint and build commands `Verification` lists; do not repeat those runs yourself. Trust `STATUS` and the exit codes the agent reports. If you need to confirm something after a `DONE`, run the narrowest check that answers the question (a single file's status, `tail -n 1` of a log the agent already produced), not the full suite again. Re-run a full verification only after a fix you dispatched, and only once.

## Git is read-only for you

Never run `git add`, `commit`, `push`, `stash`, `reset`, `checkout`, `tag`, `rebase` or `merge`, or anything else that changes the index, history or remote. Reading (`status`, `log`, `diff`, `show`, `branch`) is fine. The only git write in the lifecycle is the feature-start script run by discovery. The user stages, commits and pushes.

## Stages

| Stage     | Agent              | Prompt lines (and nothing else)                  |
| :-------- | :----------------- | :----------------------------------------------- |
| specify   | `spec-author`      | `Branch:`, `Intent brief:`                       |
| clarify   | `spec-clarifier`   | `Branch:`, `Spec:`                               |
| plan      | `spec-planner`     | `Branch:`, `Spec:`                               |
| analyze   | `spec-analyzer`    | `Branch:`, `Spec:`                               |
| tests     | `spec-test-writer` | `Branch:`, `Spec:`                               |
| implement | `spec-implementer` | `Branch:`, `Spec:`                               |
| review    | `spec-reviewer`    | `Branch:`, `Spec:`, `Base:`, `Tests checkpoint:` |

`Spec:` is `specs/<branch>/spec.md`. `Base:` is `origin/main` unless the user names another branch. Run the stages in this order, pausing at the two gates below.

## For each stage

Every agent run is a **new foreground subagent**. Never resume one or run it in the background: background runs cannot ask for tool approval, and subagent IDs do not survive. Carry earlier rounds in the prompt (`FINDINGS:`, or the questions with their `ANSWERS:`).

1. Start the agent named in the table as a subagent, by that exact name, with exactly the prompt lines above. If you cannot start that named agent, stop and say so: never substitute another agent or do the stage yourself, and do not offer to run stages manually: the independent contexts are the point. The same applies if an agent reports that it could not load its skill.
2. Read its final message: `STATUS`, `BRANCH`, `OUTPUT`, `QUESTIONS`, `SUMMARY`, `REPORT`. If `BRANCH` is not the feature branch, or the message is malformed, retry once, then treat it as `BLOCKED`.
   - `NEEDS_INPUT`: show the questions verbatim, collect the user's answers, and send the questions with their answers to a new agent as `ANSWERS:` (numbered to match). Repeat, at most five rounds, then ask the user how to proceed.
   - `BLOCKED`: if the reason names a wrong, contradictory or defective test (any stage, not only implement), dispatch a new `spec-test-writer` with that reason as `FINDINGS:` per "Tests are not yours to edit" above, then retry the blocked stage; do not ask the user to choose a fix yourself. Otherwise, if a tool or command was refused or unavailable, start one new agent with the same prompt first. If it blocks again for any other reason, show the reason verbatim, stop, and ask the user how to proceed.
   - `DONE`: check that the stage's required files exist (table below), not only the paths listed in `OUTPUT`. If one is missing, start a new agent once with the added line "Missing: <file>. Complete your skill."; if it is still missing, ask the user. Then continue.
   - An analysis report counts only if `Files read` names `spec.md`, `plan.md` and `tasks.md` and it has both the traceability matrix and the Test-ready table. Otherwise, whatever its `Result:` line says, start a fresh `spec-analyzer` once; if that report is also incomplete, treat it as `BLOCKED`.
3. Analyze and review end `DONE` with a `Result:` line in `REPORT`; act on that line, not on `STATUS`. On `FAIL`, show the Blockers and route each by its fix owner:
   - analysis: `plan`, `tasks` or `contract` to `spec-planner`; `spec` to the user;
   - review: `implementation` to `spec-implementer`; `tests` to `spec-test-writer`, then to `spec-implementer` to re-verify; `plan` or `spec` to the user.
     Send the findings as `FINDINGS:`. Then start a fresh analyzer or reviewer (a new agent, not the old one). At most two loops, then ask the user. When the user changes the spec or plan, restart from the earliest stage that change affects.
4. After a review that passes: show any Warnings and ask the user which, if any, to send to `spec-implementer` as `FINDINGS:` (then re-review). Do not loop on Warnings without the user's say.
5. At the end, summarize what each stage produced, the review result and the state of the branch. List every open risk from the plan and every "Not checked" item from the analyzer and reviewer, and ask the user whether each needs a follow-up.

| Stage     | Required files                                   |
| :-------- | :----------------------------------------------- |
| specify   | `spec.md`                                        |
| clarify   | `spec.md` with no `[NEEDS CLARIFICATION]` marker |
| plan      | `plan.md` and `tasks.md`                         |
| tests     | at least one new or changed test file            |
| implement | every task in `tasks.md` ticked                  |

## Gates

Stop at these two points and wait. Do not start the next stage until the user says to continue and the check passes.

**Gate 1: documents.** After `spec-analyzer` returns `Result: PASS` (after any fix loops).

- Tell the user that the spec, plan, tasks, contracts, data model and INDEX row are ready for review. List any Human steps from `tasks.md` (such as installs); they must be done before tests. List the paths and the analyzer's Warnings. Ask them to review and commit (suggest the message `spec: <branch>`).
- On "continue": run `git status --porcelain -- specs/<branch> specs/INDEX.md`. If anything is listed, say what is uncommitted and wait again. If the user edited the documents, ask whether to run a fresh `spec-analyzer` first. Confirm the Human steps are done (for a dependency, that the manifest and lockfile list it). Otherwise start `spec-test-writer`.

**Gate 2: tests.** After `spec-test-writer` returns `DONE`.

- Tell the user which test files were written and which fail and why (the `SUMMARY`). If the user wants test changes, send them to a new `spec-test-writer` as `FINDINGS:`. Ask them to review and commit with the message `tests: <branch>`.
- On "continue": run `git status --porcelain` for the test locations; it must be empty. Find the commit with `git log --grep "^tests: <branch>" -1 --format=%H`; if none matches, ask the user for the hash of their commit. Keep it as `Tests checkpoint:`.
- The user's "continue" here also confirms implementation; never start it without that. Then start `spec-implementer`.

**Amending tests after Gate 2.** When a test is wrong, start a new `spec-test-writer` with `FINDINGS:` (never have the implementer or yourself edit it). Ask the user to review and commit as `tests: <branch> (amendment)`, take that commit as the new `Tests checkpoint:`, then continue with implement or review. Files a blocked tests run left behind can stay: the next test writer treats this feature's own failures as expected.

## Resuming

Read the files in `specs/<branch>/` and `git status`, then start at the first stage that is not complete:

- no `spec.md`: specify; a `[NEEDS CLARIFICATION]` marker left: clarify;
- no `plan.md` or `tasks.md`: plan;
- documents complete but uncommitted (`git status --porcelain -- specs/<branch> specs/INDEX.md` lists them): run analyze, then Gate 1;
- documents committed: skip analyze (you only commit after it passed) and go to tests;
- some `<nnn>-TT-nn` ID from `tasks.md` has no test (search for the full ID): tests; all tests present but uncommitted: Gate 2;
- all tests present and committed, tasks unchecked: implement;
- all tasks checked: review.

Find the tests checkpoint with `git log --grep "^tests: <branch>" -1 --format=%H`; if none exists, ask the user for the hash, and omit the `Tests checkpoint:` line only if they say there is none.
