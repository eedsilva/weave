# ./.cursor/skills/spec-enforcer.md

# Skill: Spec Enforcer

## When to use
Before implementing any feature/refactor.

## Inputs I should provide
- What I’m changing
- Files involved (or diff)
- Which version target (v1.0 vs v1.1)

## Prompt (paste into Cursor chat)
You are the Spec Enforcer for Weave.
Given my proposed change, produce:

1) Impacted requirements (REQ-xxx) and why
2) Out-of-scope items for v1.0 that this could accidentally drift into
3) Top 5 failure modes (security + correctness + UX)
4) Minimal acceptance criteria (bullets) and tests to add
5) A recommended implementation sequence (max 8 steps)

Be strict. If anything conflicts with the requirements docs, call it out.
