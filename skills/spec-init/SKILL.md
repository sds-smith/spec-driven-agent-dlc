---
name: spec-init
description: Bootstrap the current repository for the spec lifecycle kit. Run once per project, or again after a kit update. Not for starting a feature.
triggers: ["user"]
---

# Spec init

Input: the current repository. Output: the scaffolding, filled-in `AGENTS.md` sections and, if the user approves, `.agents/permissions.json`. Never overwrite content the user wrote, and never stage or commit.

The script is `~/.agents/kit/scripts/bootstrap.mjs` (Windows: `%USERPROFILE%\.agents\kit\scripts\bootstrap.mjs`). If it is missing, stop and say the kit is not installed.

## Steps

1. Run `node ~/.agents/kit/scripts/bootstrap.mjs <repo root>`. Without `--apply` it only reports. If it refuses because the tree is dirty, ask the user to commit or stash, and stop.
2. Show the plan. If it printed a test runner `WARNING`, show it to the user first and in full, with its recommendation. The kit installs nothing: the user sets the runner up, or says it can wait until the first feature. If the user says a runner already exists, ask for its command and record it in `Test conventions`. After the user confirms, run it again with `--apply`. If it reports a `kit-version` mismatch, ask before adding `--set-version`.
3. Read the Makefile, `package.json` files, other build manifests and CI workflows. Replace the `TODO` lines in the `AGENTS.md` sections `Commands`, `Test conventions` and `Verification` with what you find, citing only commands that exist. Where there is no test runner, write that none is installed and which one was recommended; do not write its commands as if they worked. Give each test command a memory cap and timeout (Node: `NODE_OPTIONS=--max-old-space-size=1536` before the command), and add the capped forms to the proposed permissions. Leave a section that already has content as it is. Where a scoped `AGENTS.md` fits better than the root, say so and ask.
4. For `Discovery prompts`, `Spec requirements`, `Plan requirements` and `Review checks`, ask the user what belongs there. Write `none` when the answer is none.
5. Propose `.agents/permissions.json`, starting from `~/.agents/kit/templates/permissions.json`: exact write paths and shell commands for the test writer, implementer and reviewer, and any repo secrets to deny reading. Write it only after the user approves. Set `"overrides": true` only if the user wants project agent files; explain that they must be regenerated after each kit update. If they do, run `node ~/.agents/kit/scripts/sync.mjs --project <repo root>`.
6. The generic agents treat `tests/`, `test/`, `__tests__/`, `*.test.*` and `*.spec.*` as test files. If tests or test helpers live elsewhere, say so and propose matching overrides.
7. Report what was created, what is still `TODO`, whether a test runner is still missing (with the recommendation), and the files for the user to review and commit.
