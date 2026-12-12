---
name: spec-archeology
description: Look up prior decisions in existing specs for the area being changed. Use before specifying, planning, clarifying, analyzing or reviewing a change. Read-only.
---

# Spec archeology

Input: the area, files or requirement being changed. Optionally, starting specs: spec numbers already known to be relevant (for example the related specs named in a spec's Intent or a plan). Output: a report; no file is written.

## Steps

1. Open `specs/INDEX.md`. Ignore the spec for the current feature (the branch from `git branch --show-current`). Choose at most three specs by title, key paths or the files involved.
   - With starting specs, begin with those, then add any spec whose key paths match the files in question. Look up the rest of the area in full only if the starting specs do not cover it.
   - A `Superseded` spec is not authoritative: find the row whose `Supersedes` lists its number and use that one, following the chain.
   - A `Draft` spec on another branch is in-flight work: note the overlap, but it does not bind.
2. For each chosen spec read `contracts/*.md` first, then `spec.md`. Open `plan.md` or `data-model.md` only when you need design detail.
3. Do not read `research.md`, `quickstart.md`, `checklists/` or completed `tasks.md` unless asked.
4. Specs record intent at the time. Spot-check each constraint you will report against the current code and tests, at the interface or behavior it names. Mark it agrees, disagrees or unverifiable, with the file and line.
5. Return the report in this shape, with one line per item and source references instead of quotes:
   - **Relevant specs:** number, title, why it matters, status.
   - **Constraints to preserve:** the constraint, its source (spec and section), and the code check result.
   - **Disagreements:** anywhere a spec and the code differ.
   - **Not read:** other relevant specs you did not open, and why.
