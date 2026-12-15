---
name: spec-specify
description: Write spec.md for a new feature from an approved intent brief, on its feature branch. Use after discovery; not for editing an existing spec.
---

# Specify

Input:

- the feature branch: the current git branch
- the intent brief: the headings defined by `spec-discovery`, supplied by the caller

Output:

- `specs/<branch>/spec.md`
- one `Draft` row for it in `specs/INDEX.md`
  No other file is created or changed: no plan, tasks, contracts or code.

## Steps

1. Read the branch with `git branch --show-current`. It must match `^\d{3}-[a-z0-9-]+$`. If it does not, stop and say the feature has not been started (run discovery).
2. If `specs/<branch>/spec.md` already exists, stop: this skill creates specs, it does not overwrite them.
3. Check the brief has every heading (`Feature` through `Unknowns`). If it is missing or incomplete, stop and say so.
4. Create `specs/<branch>/spec.md` from `references/spec-template.md`, keeping section order and headings. Put the brief verbatim in the Intent section and never edit it afterwards.
5. Fill the template from the brief only:
   - User scenarios: `US1`, `US2`..., derived from `Goal and user value` and `Users and situations`, each with acceptance scenarios. Add priorities only when there is more than one scenario. If no clear user flow can be derived, stop and say discovery is incomplete.
   - Functional requirements: numbered (`FR-001`...), each testable and none beyond `In scope`. Also add any requirements that the `Spec requirements` section of the root `AGENTS.md`, or of the scoped `AGENTS.md` for an affected area, calls for.
   - Out of scope: copy the brief's `Non-scope`.
   - Success criteria: numbered (`SC-001`...), measurable, technology-agnostic, each verifiable without implementation details. Write as many as the feature needs.
   - Key entities: include only if data is involved; otherwise delete the section.
   - Minor unspecified details get a reasonable default, recorded under Assumptions.
   - Delete any template section that does not apply instead of leaving a placeholder.
   - A requirement about absence, removal or exclusivity ("no references to X", "only in Y", "never", "all") must say where it is checked (named paths or file kinds) and exempt `specs/`: spec documents, including this feature's own, record history and necessarily mention the thing. If you cannot state that scope from the brief, make it a clarification marker.
6. Mark every item in the brief's `Unknowns`, and every other choice that changes scope or user experience or has several reasonable interpretations, as `[NEEDS CLARIFICATION: specific question]`. Never resolve these by guessing. Order them by impact: scope, security and privacy, user experience, technical detail.
7. Self-check before finishing, including a **Satisfiable** pass (could each requirement and success criterion be met, and checked, without contradicting another requirement, a rule in `AGENTS.md`, or this spec's own text?): every brief heading is reflected; no template placeholder remains; every requirement is testable; every success criterion is free of implementation detail.
8. Add the INDEX row in the existing row format: title from the brief's `Feature`, status `Draft`, decision the brief's goal in one sentence, key paths `` `specs/<branch>/spec.md` `` (backticked; the checker rejects `-`), supersedes `-`. Run `node scripts/spec/check-index.mjs` and fix the row if it fails.
9. Report the spec path and the number of clarification markers left.
