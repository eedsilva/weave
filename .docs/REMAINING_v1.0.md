# Remaining Requirements for v1.0

**Source of truth:** [REQUIREMENTS_v1.1.md](REQUIREMENTS_v1.1.md)  
**Last updated:** February 2026

This document lists what is implemented vs remaining before v1.0 release.

**Phase 4 implemented:** Task model and storage (REQ-012), quality gates (REQ-013), approval safety (REQ-014), advisory file locks (REQ-018), runtime escalation (REQ-019), budget alerts and token rate limit (REQ-023, REQ-024), permission CLI flags (REQ-015 partial). See `weave escalate`, `weave unlock`, `weave complete-task`, and `weave start --allow <permission>`.

**Phase 5 (crash recovery):** Atomic state writes (`writeFileAtomic` in `@weave/storage`): all writes to `.weave/state.json`, `.weave/locks.json`, and `.weave/tasks.json` go through write-to-tmp-then-rename. State gets one backup (`.weave/state.json.bak`) before each write during `weave start`; on start, if the primary state file is missing or invalid, state is recovered from `.weave/state.json.bak`.

---

## Implemented (Phases 0–3 and wiring)

- **REQ-001–REQ-005:** Agent definition, providers, messaging, routing, turn model (status, max turns).
- **REQ-006–REQ-008:** Memory layers, token budget (heuristic + trim), summary store + invalidation; `buildContext` and prompt layers wired in start.
- **REQ-009–REQ-011:** Working set (config `workingSet`, max 20), structural TS/JS extraction, caps; wired into prompt via `workingSetContext`.
- **REQ-015–REQ-017:** Permission model (config + resolver), strict TOOL_REQUEST parser, tool execution flow (permission → allowlist/approval → execute → audit).
- **REQ-020–REQ-022:** NDJSON logging (turns, messages, errors), audit trail and `weave audit`, status (agent, status, age, turns, pinned, pending tool).
- **REQ-023 (partial):** Max turns per agent and per session enforced; token budget trimming in prompt; *max tokens per minute* not yet enforced in the run loop.

---

## Remaining (Phase 4 or Phase 5)

| REQ | Summary | Phase |
|-----|---------|-------|
| **REQ-012** | Task management: id, title, owner, status, deps, outputs; single claim per task; deps satisfied before claim | 4 |
| **REQ-013** | Quality gates before task completion: shell_command, agent_approval; gate failure blocks with feedback | 4 |
| **REQ-014** | Approval safety: agents cannot approve own tasks; reject cyclic approval deps | 4 |
| **REQ-015 (partial)** | Permissions via CLI flags and REPL overlay (config done; resolver supports overlays but CLI/REPL do not expose them) | 4 or 5 |
| **REQ-018** | Advisory file locks: local storage (pid + ttl), stale lock cleanup on `weave start`, `weave unlock <file>` | 4 |
| **REQ-019** | Model escalation: switch agent to another model/provider at runtime; rebuild prompt; optional N-turn limit | 4 |
| **REQ-023 (remaining)** | Enforce max tokens per minute (rate limit) when calling provider | 4 |
| **REQ-024** | Budget alerts: 80% session budget warning; 100% graceful stop | 4 |
| **Phase 5** | Crash recovery (atomic writes + backup recovery) ✓; budget enforcement polish, status UX, templates, docs, security review | 5 |

---

## Optional / deferred

- **Auto-summarization:** When history exceeds N turns, trigger agent-generated summary (SummaryStore + invalidation exist; trigger and “resummarize” execution path not implemented).
- **Pin/unpin at runtime:** REQ-009 allows “users MAY pin/unpin files at runtime”; no CLI/REPL command yet (config working set is supported).
