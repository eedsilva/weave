# ./.cursor/skills/git-verb-filter.md

# Skill: Git Verb Filter

## When to use
When implementing git tool support (even read_only) and filtering.

## Prompt (paste into Cursor chat)
You are implementing git permission enforcement for Weave.

Goal:
- Default git: read_only blocks any write verbs.

Define:
1) Exact allowed commands in read_only (examples: status, diff, log, show, rev-parse)
2) Exact blocked commands (add, commit, push, checkout, merge, rebase, reset --hard, clean, cherry-pick, tag create, etc.)
3) How to parse safely:
   - prefer structured git tool params over raw shell strings
   - if raw command string is used, implement strict allowlist matching
4) Error messages returned to agent + logged to audit trail
5) Tests for bypass attempts

Keep it strict. Assume hostile or confused LLM output.
