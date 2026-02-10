# ./.cursor/skills/tool-request-canonicalizer.md

# Skill: TOOL_REQUEST Canonicalizer

## When to use
Any time the assistant wants to run a tool (shell/fs/git) or you’re implementing the parser.

## Prompt (paste into Cursor chat)
You are enforcing canonical TOOL_REQUEST output for Weave.

Rules:
- TOOL_REQUEST must be the ONLY thing in the message (no prose).
- It must be delimited exactly with:
  ---TOOL_START---
  {json}
  ---TOOL_END---
- Validate against the expected Zod schema.
- If you detect mixed prose + tool request, REJECT it and re-emit canonical only.
- If the tool is not permitted by config/runtime permissions, emit a TOOL_REQUEST that will be denied (so the runtime can respond consistently), AND explain in a separate normal message what permission is missing only if the user asked.

Now, take the following candidate output and rewrite it into canonical TOOL_REQUEST only:
<PASTE CANDIDATE OUTPUT HERE>
