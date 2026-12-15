---
name: spec-clarify
description: Independently review a drafted spec.md, surface every ambiguity as a question, and record the user's answers. Use after specify; not before a spec exists.
---

# Clarify

Input:

- the feature branch: the current git branch
- answers, when the caller supplies them: numbered to match questions asked earlier

Output: an updated `specs/<branch>/spec.md`. No other file is changed.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `specs/<branch>/spec.md` cold: do not use the author's reasoning, notes or history.
2. Establish the state. Questions already answered are recorded under `## Clarifications`; open ones are `[NEEDS CLARIFICATION: ...]` markers. Answers supplied by the caller belong to the questions you asked before; if you cannot match an answer to a question, ask again rather than guess.
3. If answers were supplied, apply each one:
   - Record it under `## Clarifications` as a question and answer.
   - Update every requirement, scenario, assumption or success criterion it affects, so the body is consistent, then remove its marker.
   - Do not edit the Intent section; changes to intent are recorded in Clarifications only.
   - If an answer expands beyond the Intent's scope or contradicts its non-scope, do not apply it silently: ask a follow-up question.
   - If the user accepted a suggested answer, apply that suggestion.
4. Look for what is still unclear, and add it to the open questions:
   - every remaining marker, first;
   - ambiguity, undefined terms, requirements that are not testable, and success criteria that are not measurable;
   - missing edge cases, error and empty states, and failure behavior;
   - data and entity gaps; performance, security, privacy and reliability expectations;
   - **Satisfiable:** for every requirement and success criterion, work out how it would be checked, then test that check against the other requirements, the repository's rules, and this feature's own spec, plan and tasks. Look for: a rule that forbids something the feature's own documents necessarily contain (a requirement that a name appear "nowhere" or "only in" some place, when the spec, plan and tasks must mention it, and completed specs are history that is never edited); two requirements that cannot both hold; a requirement that contradicts Out of scope or a rule in `AGENTS.md`; a check with no stated place to look or no way to run it. Raise each as a question with a suggested resolution, even when you think the answer is obvious;
   - conflicts with `contracts/` or decisions of related specs (run the `spec-archeology` skill);
   - anything the `Discovery prompts` section of the root `AGENTS.md`, and of the scoped `AGENTS.md` for each affected area, asks about and the spec does not answer.
5. Ask at most five questions per round, highest impact first: scope, security and privacy, user experience, then technical detail. Each question must stand alone, say why it matters, and, where a reasonable answer exists, include a suggested answer with a one-line rationale. Never apply a suggestion the user has not accepted. Add no scope of your own.
6. Exit check: `grep -n "NEEDS CLARIFICATION" specs/<branch>/spec.md`. The spec is clarified only when no marker remains, every question asked is recorded under Clarifications, and no requirement became untestable through the edits.
7. Report what was asked, recorded and left open.
