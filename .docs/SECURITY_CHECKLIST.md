# Security checklist (v1.0)

Use this checklist for release sign-off. All items apply to the v1.0 codebase.

## API keys and secrets

- [x] **API keys only from environment.** Config stores only the environment variable name (`apiKeyEnv`); keys are read from `process.env[apiKeyEnv]` in provider adapters. No keys in config files or in logs.
- [x] **No keys in state or audit.** `.weave/state.json`, `.weave/locks.json`, `.weave/tasks.json`, and `.weave/audit.ndjson` do not contain API keys or other secrets. State holds agent status, turn counts, summaries, and escalation state only.

## Tool execution

- [x] **Explicit permission and approval.** Tools run only after permission (config or CLI `--allow`) and, when required, user approval via `weave allow`. No implicit execution from agent output.
- [x] **Strict TOOL_REQUEST parsing.** Agent output is parsed for a single block between `---TOOL_REQUEST---` and `---END_TOOL_REQUEST---`; arbitrary code or commands outside that block are not executed.
- [x] **Audit trail.** Every tool attempt (allowed, denied, approved, executed) is logged to the audit file with agent, tool, target, status, and optional output summary/error. No execution without an audit entry.

## State and persistence

- [x] **Atomic writes.** State, locks, and tasks are written via write-to-temp-then-rename so a crash during write does not corrupt the primary file. Optional backup for state (`.bak`) for recovery.
- [x] **No sensitive data in state.** State contains only what is needed for resume: agent status, turn counts, summaries (agent-generated), escalation state, pending tool request (tool/target metadata). No user secrets or API keys.

## Logging

- [x] **Session log (NDJSON).** Logs turn events (agentId, turn count), message events (from, to, body, msgId), and errors (message, error string). **Message bodies are logged.** Do not paste secrets into agent messages; use env vars or secure channels for secrets.
- [x] **Audit log.** Logs tool attempts with tool name, target, status, optional output summary and error. Output summary may contain truncated or summarized tool output; ensure tool outputs do not include secrets if the audit file is shared.

## Recommendations

- Keep `.weave/` and `logs.ndjson` out of version control and shared storage if they might contain sensitive context.
- Run `weave validate` before start to ensure task approval graph has no self-approval or cycles.
