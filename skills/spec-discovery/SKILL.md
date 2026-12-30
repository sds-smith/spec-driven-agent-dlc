---
name: spec-discovery
description: Use when the user asks for a new feature or a change in behavior and no feature branch is active. Interview the user to fill gaps in intent, then start the feature branch and the spec workflow. Not for questions, bug triage or trivial edits.
---

# Discovery

Input: the feature description, which is `$ARGUMENTS` if present, otherwise the user's triggering message. This skill creates no files itself; its only side effect is the branch script in step 6.

## Before starting

- If `git branch --show-current` matches `^\d{3}-[a-z0-9-]+$`, a feature is in progress. Do not start another: ask whether to resume it with the `spec-orchestrate` skill, and stop.
- If the request is a bug, say so and ask whether it needs a spec. If the user says no, stop.
- Run `node ~/.agents/kit/scripts/test-runner.mjs <repo root>` (Windows: `%USERPROFILE%\.agents\kit\scripts\test-runner.mjs`). Exit 2 means a runner is missing. Ignore it if `Test conventions` names a test command that works here, or the warning concerns only areas this request does not touch. Otherwise show the warning and ask the user to choose: set the runner up first (recommended; stop here), or continue and have the plan include it. If they continue, add to the brief's `Constraints`: "No test runner installed; the plan must add <recommended runner> before the tests stage."
- If the request is one vague sentence, open with two or three framing questions (who is it for, what should be different afterwards).

## Steps

1. Run the `spec-archeology` skill for the affected area. Use its result to avoid asking what is already decided and to notice conflicts with prior specs.
2. Interview the user:
   - At most four questions per round, highest impact first; none the code or an earlier spec already answers.
   - Open-ended by default; offer two or three options only when the choice is discrete.
   - Cover, where the request leaves a gap: goal and user value, who and what situation, scope and non-scope, constraints, success criteria, edge cases, host-affecting actions, conflicts with prior specs.
   - Read the `Discovery prompts` section of the root `AGENTS.md`, and of the scoped `AGENTS.md` for each area the request touches; ask what they list wherever the request leaves a gap.
   - "I don't know" is a valid answer: record it as an unknown. Never fill a gap with an assumption, and do not propose designs.
   - Stop when every brief field below is answered or an explicit unknown, or after four rounds.
3. Draft the intent brief, at most 300 words, with exactly these headings: `Feature` / `Goal and user value` / `Users and situations` / `In scope` / `Non-scope` / `Constraints` / `Success criteria` / `Host-affecting actions` (or `none`) / `Related specs` (number and why) / `Unknowns`. Every unresolved question goes under `Unknowns`.
4. Choose a short name: 2-4 lowercase hyphenated words, action-noun when possible, acronyms kept (`add-user-auth`, `fix-payment-timeout`).
5. **Exit gate.** Show the brief and short name; the user must explicitly confirm or request changes. Never infer approval. On changes, revise and ask again; on new information, return to step 2.
6. After explicit confirmation only, run `node scripts/spec/start-feature.mjs <short-name>`. It prints the branch name. If it fails, show the error, help the user fix it and rerun only the script, not the interview.
7. Continue with the `spec-orchestrate` skill, passing the printed branch name and the confirmed brief unchanged. If you cannot load that skill, say so and stop; do not run the stages yourself.
