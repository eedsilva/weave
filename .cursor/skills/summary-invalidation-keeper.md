# ./.cursor/skills/summary-invalidation-keeper.md

# Skill: Summary Invalidation Keeper

## When to use
When implementing agent-generated summaries and context injection.

## Prompt (paste into Cursor chat)
You are preventing stale/incorrect summaries from poisoning context.

Design and implement rules:
1) When to generate summaries (every N turns, on budget pressure, on shutdown)
2) How to mark summaries with provenance (turn range, hash)
3) Invalidation:
   - if summary file missing/corrupt → don’t inject
   - if pinned facts changed → force regenerate or flag
   - if session resumed from crash → detect incomplete tail and regenerate
4) Ensure invalidated summaries are removed from context until regenerated
5) Tests

Keep it conservative and v1.0-aligned.
