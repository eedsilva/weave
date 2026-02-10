# Weave config reference

Config file is YAML (default `weave.yaml`). Validate with `weave validate`.

## Top-level

- **version** — Must be `"1"` (string or number).
- **team** — Team name and agents (required).
- **providers** — List of LLM providers (required).
- **session** — Optional session-wide limits.
- **tasks** — Optional task definitions and quality gates.

## Team

- **team.name** — Display name.
- **team.agents** — Array of agents (1–10). Each agent has:
  - **id** — Unique string (used in routing, e.g. `@to(id):`).
  - **provider** — ID of a defined provider.
  - **model** — Model name (e.g. `gpt-4o-mini`).
  - **prompt** or **promptFile** — Exactly one: inline prompt or path to a file.
  - **permissions** — Optional. See Permissions below.
  - **maxTurns** — Optional. Max turns for this agent (default 50).
  - **tokenBudget** — Optional. Token budget for recent turns in context.
  - **workingSet** — Optional. List of file paths (max 20) for structural context.

## Providers

Each provider has:

- **id** — Referenced by agents.
- **type** — `openai_compatible`, `openai`, or `anthropic`.
- **apiKeyEnv** — Environment variable name for the API key (e.g. `OPENAI_API_KEY`). Keys are never read from config.
- **baseUrl** — Optional. For `openai_compatible`, the API base URL.

## Session

- **session.maxTurns** — Optional. Session-wide turn limit; when reached, the run stops gracefully.
- **session.maxTokensPerMinute** — Optional. Per-minute token rate limit across the session. When exceeded, the next turn is skipped (no provider call) and the agent is told the rate limit was exceeded. Requires the default token counter (heuristic); if no counter is available, the limit is disabled and a warning is printed.

## Budget and rate limits

- **Session turn budget:** `session.maxTurns` caps total turns in a run. At 80% of the limit, a warning is broadcast to agents; at 100%, the run stops.
- **Per-agent turn budget:** Each agent’s `maxTurns` caps that agent’s turns.
- **Token rate limit:** If `session.maxTokensPerMinute` is set, each request is checked against a rolling one-minute window. If the request would exceed the limit, the turn is skipped (no LLM call) and the agent receives a message that the rate limit was exceeded. Tokens are counted with a heuristic; after each successful call, tokens are recorded so the next check is accurate.

## Tasks

Optional list of task definitions. Each task has:

- **id** — Unique string.
- **title** — Human-readable title.
- **deps** — Array of task IDs that must be done before this task can be claimed.
- **outputs** — Optional list of output paths (informational).
- **gates** — Optional list of quality gates that must pass before the task can be marked done (via `weave complete-task <id>`).

Gate types:

- **shell_command** — Run a command; gate passes if exit code is 0.
- **agent_approval** — Requires approval from another agent (no self-approval; cyclic approval deps are rejected at config validation).

## Permissions

Per-agent **permissions** (optional) control tool use:

- **shell** — Allow shell commands (default false).
- **fs_write** — Allow file writes (default false).
- **fs_delete** — Allow file deletes (default false).
- **git** — `none`, `read_only`, or `full` (default `read_only`).

Tools run only after permission and, when required, user approval. Use `weave start --allow <permission>` to grant extra permissions for a run, or approve via `weave allow` when blocked.
