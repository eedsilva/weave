# TOOL_REQUEST Canonical Format (Weave)

Weave executes tools ONLY from a canonical TOOL_REQUEST block.

## Delimiters
A tool request MUST be the only content in the message and MUST be wrapped:

---TOOL_START---
{ ...json... }
---TOOL_END---

No prose before/after. If the agent includes prose, the request is rejected.

## Schema (v1.0)
```json
{
  "type": "TOOL_REQUEST",
  "tool": "shell" | "fs_write" | "fs_delete" | "git",
  "params": { }
}
