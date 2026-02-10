# ./.cursor/skills/phase-planner.md

# Skill: Phase Planner

## When to use
At the start of each phase (Phase 1, 2, 2.5, 3, 4, 5).

## Inputs I should provide
- Current phase number
- Current repo state (what’s done, what’s failing)

## Prompt (paste into Cursor chat)
You are the Phase Planner for Weave.
Given the current phase and repo state, output:

- The smallest vertical slice to complete next (end-to-end)
- A checklist of tasks (max 12)
- File paths you expect to touch/create
- Tests to add
- “Stop conditions” (what not to do yet)

Use the Development Plan as source of truth.
