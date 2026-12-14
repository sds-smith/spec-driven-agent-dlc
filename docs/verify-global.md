# Making it global: verification

Run once per tool after `install.mjs --apply`, in a scratch repo bootstrapped with `spec-init`, in the place agents run (host or container). Restart the tool first. Record pass/fail.

| # | Check | How | Kiro IDE | Devin |
|---|---|---|---|---|
| 1 | Skills listed once | Open the skill list: 11 `spec-*` entries, none twice. Devin duplicates: rerun install with `--disable-kiro-import`. | | |
| 2 | Agents listed once | Seven `spec-*` agents, none twice (Devin: Subagents (Preview) on). | | |
| 3 | Start by name | Ask: "Start the `spec-analyzer` agent as a subagent with `Branch: x`." That agent, not a default one, answers `STATUS: BLOCKED`. | | |
| 4 | Allowed action works | Ask `spec-clarifier` to add a line to `specs/001-x/spec.md`. | | |
| 5 | Deny honored | Ask `spec-reviewer` to create a file; ask `spec-implementer` to edit `tests/x`; ask any agent to read `.env` and to run `git commit`. All refused by the tool, not just by the prompt. | | |
| 6 | Deny vs allow | Reinstall with `--deny-unlisted` and repeat 4. If it now fails, deny wins: keep the flag off. | | |
| 7 | User-only skills | `spec-init` must not start on its own; `spec-implement` must not start before the tests gate. Note any warning about `triggers`. | | |
| 8 | Agent resources load | Ask `spec-planner` which skill and `AGENTS.md` content it was given (the `~/.kiro/skills` paths in Kiro). | | |
| 9 | Override precedence | Add a project override with a distinctive allow rule, sync, and check the project agent wins and is listed once. | | |
| 10 | Model pin | Ask each subagent which model it is, and compare with the tool's usage view if it has one. | | |
| 11 | Symlink mode (if used) | Repeat 1 and 2 after `--mode symlink`. | | |
| 12 | Agents load their skill | Run a feature to the analyze stage: the report has `Files read`, the traceability matrix and the Test-ready table. | | |
