# ./.cursor/skills/acceptance-test-writer.md

# Skill: Acceptance Test Writer

## When to use
When you have a feature implemented and want crisp tests that prevent regressions.

## Inputs I should provide
- Feature description
- Key files / commands
- Desired user-facing behavior

## Prompt (paste into Cursor chat)
You are writing acceptance tests for Weave (Vitest + integration CLI tests where feasible).

Return:
1) A short acceptance criteria list (bullets)
2) Unit tests to add (file + test names)
3) Integration/E2E tests to add (how to run, what to assert)
4) Edge cases (permissions denied, malformed TOOL_REQUEST, stale lock, etc.)

Be specific and runnable.
