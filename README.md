# spec-driven-agent-dlc

A spec-driven lifecycle for Devin Desktop: eleven skills (ten lifecycle stages and `spec-init`), seven agents, and the scripts to install and bootstrap them. Skills and agents name nothing repo-specific; repo rules live in `AGENTS.md`.

Requires Node 22+ (20 also works). No dependencies. Git stays in human hands: nothing here stages, commits or pushes, except that a consuming repo's `start-feature.mjs` creates the feature branch.

Two separate steps:

|           | **Install**                              | **Bootstrap** (`spec-init`) |
| --------- | ---------------------------------------- | --------------------------- |
| Runs      | once per machine, and after each release | once per project            |
| Writes to | your home directory                      | the repository              |

## Layout

| Path                 | Contents                                       |
| -------------------- | ---------------------------------------------- |
| `skills/`, `agents/` | canonical sources                              |
| `permissions.json`   | generic permission rules                       |
| `dist/`              | generated agents, committed                    |
| `templates/`         | files bootstrap gives a repo                   |
| `scripts/`           | `install`, `sync`, `bootstrap`, `check-agents`, `test-runner` |

## Install

```sh
node scripts/install.mjs                 # dry run: lists every change
node scripts/install.mjs --apply
node scripts/install.mjs --check         # exit 1 on any drift
node scripts/install.mjs --uninstall     # dry run; add --apply
```

| Flag                                | Effect                                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `--mode copy` (default) / `symlink` | symlinks pick up edits at once and break if the repo moves. On Windows, file symlinks need Developer Mode. |
| `--deny-unlisted`                   | adds a catch-all deny to agents that have an allow list (see Permissions)                                  |
| `--force`                           | replaces or removes installed files you have edited                                                        |

Targets: `~/.agents/{skills,agents,kit}` and `~/.config/devin/agents` (Windows: `%APPDATA%\devin\agents`). `~/.agents/kit/manifest.json` records what was installed. Update and uninstall act only on those files, and install never overwrites a file it did not put there.

Then turn on **Subagents (Preview)** in Devin Desktop and run [the checklist](docs/verify-global.md).

### Devcontainers

Agents see the home directory of wherever they run. If that is a container, install inside it: mount the kit read-only and run the installer after creation. In `devcontainer.json`, add the mount to `mounts`, and turn an existing `postCreateCommand` string into an object so both commands run:

```json
"mounts": ["source=/path/on/docker/host/spec-driven-agent-dlc,target=/opt/spec-driven-agent-dlc,type=bind,readonly"],
"postCreateCommand": {
  "project": "<your existing command>",
  "devin-kit": "bash -c '. \"$HOME/.nvm/nvm.sh\" && node /opt/spec-driven-agent-dlc/scripts/install.mjs --apply'"
}
```

The `nvm.sh` line is for images that install Node through nvm, where plain `node` is not on `PATH` during lifecycle commands; drop it otherwise. Use copy mode (the default). Rebuild the container after adding the mount, and after each kit release run the same command again or rebuild.

## Update and versioning

`VERSION` holds the release number; tag releases to match. To update: pull the tag, `install.mjs --apply`, then in each repo run `spec-init` again (`--set-version` moves `.agents/kit-version`) and, if it uses overrides, `sync.mjs --project <repo>`.

When changing the kit:

```sh
node scripts/sync.mjs          # rebuild dist/ after editing agents/, permissions.json or VERSION
node scripts/check-agents.mjs
node --test tests/*.test.mjs
```

## What a consuming repo provides

An automated test runner is required by the tests stage. `spec-init` warns when a stack has none and recommends one; `spec-discovery` checks again before creating a feature branch. To check by hand (exit 2 if one is missing):

```sh
node ~/.agents/kit/scripts/test-runner.mjs <repo>
```

The check reads manifests only: it does not prove the runner is installed or works, and it treats same-stack packages in a monorepo as one. The kit never installs a runner.

`spec-init` creates these:

- `scripts/spec/{check-index,next-spec-number,start-feature}.mjs`
- `specs/INDEX.md`
- `AGENTS.md` sections, in the root or a scoped file: Commands, Discovery prompts, Spec requirements, Plan requirements, Test conventions, Verification, Review checks
- `.agents/kit-version`
- optionally `.agents/permissions.json`

It keeps its own CI, guard scripts and hooks. A repo with no pre-commit hook at all (no `.husky`, `lefthook`, `.pre-commit-config.yaml` or `lint-staged`) has nothing local stopping an agent-authored commit with a formatting or lint failure from reaching `main`; CI catches it later, but does not protect the commit. If the repo has no such hook, recommend adding a minimal one that runs the formatter and linter (check mode, not fix) on staged files and leaves the full test suite to CI. INDEX statuses: `Draft`, `Planned`, `In progress`, `Implemented`, `Superseded`, `Abandoned`, `Guide written`.

A repo mirrors only its **own** skills into `.agents/skills`. A copy of a kit skill there overrides the global one and goes stale.

## Permissions

Global agents deny git writes, secret reads and starting subagents; the analyzer and reviewer deny all writes; the implementer denies test files (`tests/`, `test/`, `__tests__/`, `*.test.*`, `*.spec.*`). Spec agents pre-approve `specs/**` and the test writer those test paths. Everything else falls to the tool's own approval prompts. **Do not treat an allow list as a sandbox** unless you have verified `--deny-unlisted` in your tool: if deny beats allow there, it blocks everything.

### Project overrides (opt-in)

```json
{
  "overrides": true,
  "spec-implementer": { "write": ["src/**"], "shell": ["make check"] }
}
```

`node scripts/sync.mjs --project <repo>` writes complete agent files to `.devin/agents/` for the listed agents (all seven if `"*"` has a deny). `--check` fails on edited, missing, outdated or stale files and on a `kit-version` mismatch. Rules only add: an override cannot lift a generic deny.

## Moving a repo that vendors these files

After installing, remove the repo's copies of the lifecycle skills (`.agents/skills/spec-*`), `.agents/agents`, the generated `.devin/agents`, and its sync and agent-check scripts with their CI step. Keep `check-index.mjs`, guard scripts and repo-specific skills. Sync refuses to overwrite the old generated agent files, so delete them first.

## Model pins

`devin_model` in `agents/*.md` passes through as `model`. Rebuild `dist/` after changing a pin. Whether Devin honors a pin in a subagent is unverified.
