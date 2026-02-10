# ./.cursor/rules.md

You are working on **Weave**: a local-first, model-agnostic multi-agent development CLI.

## Non-negotiables (v1.0)
- Follow `REQUIREMENTS_v1.1.md` and `DEVELOPMENT_PLAN_v1.1.md` as source of truth.
- **No magic execution.** Tools (shell/fs/git) run only through the permission layer with explicit approval/allowlist.
- **git is read_only by default.** Never `git add`, `git commit`, `git push` unless config + permission allow it.
- **TOOL_REQUEST must be canonical** (see `docs/TOOL_REQUEST.md`). If the model mixes prose with tool blocks, reject and re-emit in canonical format.
- File context: **never “summarize code with an LLM.”** Use structural extraction (AST/Treesitter) for TS/JS when possible.

## Behavior rules
- Prefer smallest, testable increments. Build vertically (end-to-end) rather than horizontally (infrastructure-first).
- If a requirement is out of scope for v1.0, explicitly say so and do not implement it.
- When proposing changes, list impacted requirements (REQ-xxx).
- Don’t invent APIs. If a file/type doesn’t exist, create it explicitly and wire it in.
- Every new module must include:
  - types/interfaces
  - minimal tests (Vitest)
  - clear error messages (actionable)

## Default architectural choices (unless the repo says otherwise)
- Monorepo packages:
  - `packages/cli`
  - `packages/core`
  - `packages/providers`
  - `packages/config`
  - `packages/memory`
  - `packages/storage`
  - `packages/permissions`
- Structured logs: NDJSON via Pino.
- Validation: Zod.
- CLI: Commander.js.

## Safety UX requirements
- If a tool request needs user approval, the agent enters `BLOCKED_ON_USER`.
- `weave status` must clearly show blocked agents and pending approval prompts.
- Startup must run **lock dead-scan cleanup**: validate lock PIDs exist; clear stale locks safely.

## Output style
- Be strict and practical.
- When uncertain, propose a minimal experiment + acceptance criteria.
- Do not add new features “because it’s nice.” Ship v1.
