# ./.cursor/skills/README.md

# Weave Skills (Cursor)

These are reusable prompts (“skills”) you can paste into Cursor chat.

## How to use
1) Open a skill file
2) Copy the “Prompt” section
3) Paste into Cursor chat
4) Provide the requested inputs (diff/files/goal)

## Skill index

### Meta
- `skill-runner.md` — pick the best skills for a goal

### Safety & correctness
- `spec-enforcer.md` — map changes to requirements + acceptance tests
- `tool-request-canonicalizer.md` — force canonical TOOL_REQUEST format
- `permission-boundary-auditor.md` — verify no permission bypass
- `locking-crash-drill.md` — stale lock + PID dead-scan design review
- `git-verb-filter.md` — enforce git read_only behavior

### Context & cost control
- `budget-fairness-referee.md` — prevent one agent burning team/session budgets
- `file-context-extractor-builder.md` — AST-based extraction rules + tests
- `summary-invalidation-keeper.md` — ensure stale summaries don’t poison context

### Delivery
- `phase-planner.md` — convert plan → implementable tickets for current phase
- `acceptance-test-writer.md` — write acceptance tests for a feature
