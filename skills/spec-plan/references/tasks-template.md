# Tasks: <feature>

**Branch**: `<branch>` | **Plan**: `specs/<branch>/plan.md`

Task format: `- [ ] T001 [P] [US1] Description (files) - satisfies FR-001; depends on T000; makes <nnn>-TT-01 pass`
`[P]` means it can run in parallel (different files, no dependencies). `[US1]` is optional. `<nnn>` is this branch's numeric prefix (the branch is `<nnn>-<short-name>`); it makes the ID unique across features, since plain `TT-01` is reused by every spec and a search for it elsewhere returns unrelated hits.

## Human steps

Done by the user before the tests stage, such as installing an approved dependency (exact command). Or "none".

## Tests prerequisites

Test support work the tests stage does first (loader, helpers, fixtures, runner setup). Or "none".

## Test targets

Read by the tests stage. Tests are not tasks. Locations and commands come from `Test conventions` in `AGENTS.md`.

| ID          | Requirement | Level   | Must verify |
| :---------- | :---------- | :------ | :---------- |
| <nnn>-TT-01 | FR-001      | <level> | <behavior>  |

## Tasks

Order: interfaces and contracts, core logic, user-facing layers, integration. Group by user scenario when the spec has several priorities; otherwise by layer.

### <Group>

- [ ] T001 <description> (<files>) - satisfies <FR-nnn>; makes <nnn>-TT-nn pass

## Completion checks

| Success criterion | Verified by |
| :---------------- | :---------- |
