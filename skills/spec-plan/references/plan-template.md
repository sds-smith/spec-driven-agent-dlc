# Plan: <feature>

**Branch**: `<branch>` | **Spec**: `specs/<branch>/spec.md`

## Summary

<Primary requirement and technical approach, 3-5 sentences.>

## Technical context

Only what differs from `AGENTS.md`; delete lines that do not apply.

- **Affected areas**: <areas, matching the scoped AGENTS.md files>
- **New dependencies**: <name, version, why, last publish, advisories, how checked; or none>
- **Storage or data changes**: <what>
- **Performance or resource impact**: <expected effect on the stated constraints>

## Rules Check

_GATE: complete before writing `plan.md`; re-check before deriving `tasks.md`._

Read the root `AGENTS.md` and the scoped `AGENTS.md` for each affected area. Record one row for every invariant and every "Plan requirement" they list:

| Rule | Source file | Status (pass / waived / n/a) | Evidence |
| :--- | :---------- | :--------------------------- | :------- |

A waiver needs a reason and the user's approval; record both. Changing a documented invariant itself is a waiver and needs its own spec.

## Decisions

| Decision | Alternatives rejected | Why |
| :------- | :-------------------- | :-- |

## Affected files

| Path | New / modify | Requirements |
| :--- | :----------- | :----------- |

## Data model

<Entities, fields, relationships, state changes; or "none". Move to `data-model.md` if long.>

## Contracts

<Each interface added or changed, with its file under `contracts/` and any earlier contract it replaces; or "none".>

## Requirement coverage

| Requirement | Addressed in | Verified by (test level) |
| :---------- | :----------- | :----------------------- |

## Risks and open items

<Or "none".>
