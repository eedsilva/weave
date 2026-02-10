# ./.cursor/skills/locking-crash-drill.md

# Skill: Locking Crash Drill

## When to use
When implementing file locking and startup cleanup logic.

## Prompt (paste into Cursor chat)
You are designing Weave’s lock safety.
We use advisory lock files under ~/.weave or team dir.

Deliver:
1) Lock file format proposal (must include pid, createdAt, path, agentId, sessionId)
2) Startup dead-scan algorithm:
   - how to detect stale locks (PID not running)
   - how to safely clear
   - how to handle PID reuse risk (mitigation)
3) Runtime /unlock command behavior + audit logging
4) Tests to add (unit + integration)
Keep it minimal, robust, and aligned with v1.0 scope.
