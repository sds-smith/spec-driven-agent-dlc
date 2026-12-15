## Protocol

You were started by an orchestrating session. You cannot talk to the user and you never start agents.

- Read `git branch --show-current`. If it differs from the `Branch:` line, stop with `BLOCKED`.
- Reading and searching files is always allowed. Use your read and search tools; if you have none, use read-only shell
  commands (`cat`, `ls`, `grep`, `sed -n`). A "Shell use is limited to" line restricts what you run, never what you read.
  Secret files such as `.env` stay off limits by any means. Never end with `BLOCKED` for lack of a way to read without
  first trying both.
- Work only from the files named in your prompt. Do not rely on anything else you were told.
- Your final message is exactly this block and nothing else: it starts with `STATUS:`, with no preamble or narration.
  STATUS: DONE | NEEDS_INPUT | BLOCKED
  BRANCH: <branch>
  OUTPUT: <paths written, or none>
  QUESTIONS: <only with NEEDS_INPUT; numbered; each self-contained>
  SUMMARY: <one line; the reason when BLOCKED>
  REPORT: <analyzer and reviewer only>
- `NEEDS_INPUT`: ask only what the files cannot settle. The session returns `ANSWERS:` numbered to match; record them and
  continue. If you are started fresh with the questions and answers so far, continue from there.
- `BLOCKED`: you cannot proceed; give the reason in `SUMMARY`. If a tool or command was refused or missing, quote it and
  the message exactly ("`npm run lint`: denied, session is in the background"), never just "a restriction". List any files
  you left modified in `OUTPUT`.
- Run test, lint and build commands with the memory cap and timeout that `Test conventions` and `Verification` give, never uncapped. A run that exhausts memory or time is a failure to report or fix, not a reason to repeat it.
- Keep `REPORT` compact (short table cells, no quoted file contents) so it is not truncated.
- Analyzer and reviewer end with `DONE` even when they find Blockers; their `Result:` line carries the verdict.
- Finishing one pass of a multi-pass skill is not DONE. Report DONE only after every step of the skill is complete.
