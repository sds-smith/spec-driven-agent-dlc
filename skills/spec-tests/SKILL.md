---
name: spec-tests
description: Write failing tests for a feature's test targets before any implementation exists. Use after analysis passes; not to change application code.
---

# Tests

Input: the feature branch (the current git branch).

Output: new or updated test files, and a report. No application code is written.

## Steps

1. Read the branch with `git branch --show-current`; it must match `^\d{3}-[a-z0-9-]+$`. Read `specs/<branch>/spec.md` (acceptance scenarios, edge cases), `plan.md` and `contracts/`, and the `Test targets` in `tasks.md`. If any of these is missing, or a test target is too vague to test, stop and say which.
2. Read the `Test conventions` section of the root `AGENTS.md`, and of the scoped `AGENTS.md` for each affected area: where tests live, naming, fixtures, what must be mocked, and how to run them. Read nearby existing tests and reuse their helpers and style.
3. Run the relevant existing tests first and record the baseline. If they already fail, report that and stop.
4. For each test target, write the test or tests at the stated level:
   - Verify behavior through the public interface or contract named in the spec and plan, never through internals you expect the implementation to have.
   - Put the target ID (`TT-nn`) in the test's name or title, following the repo's naming rules, so it can be found by search.
   - Cover the acceptance scenarios and edge cases the target refers to, including failure and empty states.
   - Mock external I/O as the conventions require.
5. If the spec changes behavior that an existing test asserts, update that test now and list it in the report. The implementation stage may not edit tests.
6. Run the new tests. Each must fail, and for the right reason: the behavior or interface named in the plan is missing. A failure from a typo, a wrong fixture, a missing dependency or the environment is a defect in the test; fix it and rerun. A test that passes before any implementation is a finding: either the behavior already exists or the test is too weak; say which.
7. Report one row per test target: the tests written (file and name), the result and the reason, and the baseline. List existing tests you updated, any target you could not cover, and why.
