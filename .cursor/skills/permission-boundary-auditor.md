# ./.cursor/skills/permission-boundary-auditor.md

# Skill: Permission Boundary Auditor

## When to use
Before merging anything involving tool execution, shell commands, file writes, git ops, quality gates.

## Inputs I should provide
- Relevant code paths (tool execution, permissions, approval prompts)
- Any recent diffs

## Prompt (paste into Cursor chat)
You are the Permission Boundary Auditor for Weave.
Audit the implementation for bypasses.

Checklist:
- No tool executes directly from agent prose (must be TOOL_REQUEST parsed).
- Permission checks happen BEFORE allowlist checks and BEFORE execution.
- User approval is required unless allowlisted.
- Permissions remain STATIC during /escalate (no implicit new permissions).
- All tool executions write audit.ndjson with approval_method.
- git read_only blocks write verbs (add/commit/push/checkout/merge/rebase).
- weave status shows BLOCKED_ON_USER when awaiting approval.

Return:
1) Any bypasses found (with file/line)
2) Required fixes
3) Security test cases to add (Vitest)
Keep it concrete.
