# ./.cursor/skills/budget-fairness-referee.md

# Skill: Budget Fairness Referee

## When to use
When implementing budgets (turns/tokens), maxTurnsPerSession, maxTurnsPerAgent, rate limiting.

## Prompt (paste into Cursor chat)
You are preventing budget starvation in Weave.

Design:
1) Budget model that prevents a single chatty agent from consuming the whole session cap
   - per-agent caps + session cap
   - fair-share or weighted fairness (simple)
2) Add a broadcast “BUDGET_ALERT” at 80% session usage
   - format and where it triggers
   - how agents should respond (summarize/stop)
3) Status UX: show turns used/max per agent + session
4) Tests to verify fairness + alert broadcasting

Keep it v1.0-simple: no fancy scheduler unless needed.
