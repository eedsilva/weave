# Weave commands

All commands run from the project directory. Default config path is `weave.yaml`; override with `-c, --config <path>` where supported.

| Command | Description |
|--------|-------------|
| **init** | Create a minimal or templated config if the file does not exist. |
| **validate** | Validate weave config (structure, provider refs, task deps). |
| **start** | Start the agent loop. |
| **stop** | Stop and clear state (removes `.weave/state.json`). |
| **status** | Show agent status table plus session/tasks/locks summary. |
| **allow** | Approve pending tool request and execute; then run `weave start` to continue. |
| **audit** | Print tool audit trail (NDJSON). |
| **invalidate-summary** | Mark agent summary invalid (omit `--agent` for all). |
| **resummarize** | Invalidate summary and request regeneration on next run. |
| **unlock** | Remove advisory lock for a file. |
| **escalate** | Escalate an agent to another provider/model (applies on next start). |
| **complete-task** | Run quality gates for a task and mark done if they pass. |

## Main options

- **init**
  - `-c, --config <path>` — Config file path (default `weave.yaml`).
  - `-t, --template <name>` — Template: `minimal`, `pair`, `fullstack-dev` (default `minimal`).
- **validate**
  - `-c, --config <path>` — Config file path.
- **start**
  - `-c, --config <path>` — Config file path.
  - `--allow <permission>` — Grant permission for this run; repeat for multiple (e.g. `shell`, `fs_write`, `git`).
- **status**
  - `-c, --config <path>` — Config file path.
- **allow**
  - `-c, --config <path>` — Config file path.
  - `-a, --agent <id>` — Agent ID (default: first with pending request).
- **audit**
  - `-f, --file <path>` — Audit file path (default `.weave/audit.ndjson`).
  - `--json` — Output raw NDJSON lines.
- **invalidate-summary** / **resummarize**
  - `-c, --config <path>` — Config file path.
  - `-a, --agent <id>` — Agent ID.
- **unlock** — Positional: `<file>` path to unlock.
- **escalate**
  - `-c, --config <path>` — Config file path.
  - `-a, --agent <id>` — Agent ID (required).
  - `-p, --provider <id>` — Provider ID (required).
  - `-m, --model <name>` — Model name (required).
  - `-t, --turns <n>` — Max turns for this escalation (default 10).
- **complete-task** — Positional: `<taskId>`. Option `-c, --config <path>`.

Run `weave <command> --help` for full help.
