# Weave Multi-Agent CLI — Development Plan (v1.1)

**Target:** v1.0 MVP
**Timeline:** 12 weeks
**Status:** Final

---

## 1. Development Strategy

**Goal:** Ship a safe, usable multi-agent CLI with strong observability and explicit control.

**Guiding Rules:**

1. Safety before capability
2. Local-first validation
3. No external dependencies in v1
4. Fail early, fail visibly

---

## 2. Architecture Overview

```
packages/
  cli/
  core/
    agent/
    messaging/
    tasks/
    tools/
    escalation/
  providers/
  memory/
  permissions/
  storage/
  config/
```

---

## 3. Implementation Phases

---

## Phase 0 — Setup (Week 1)

* Monorepo (pnpm)
* TypeScript config
* Vitest
* ESLint + Prettier
* CI pipeline

**Exit:** clean build + test

---

## Phase 1 — Core Runtime (Weeks 2–3)

* YAML config loader + Zod validation
* Message bus + routing parser
* Agent lifecycle (mock LLM)
* Agent status tracking

**Exit:** mock agents exchange messages

---

## Phase 2 — Providers & CLI (Weeks 4–5)

* OpenAI-compatible provider
* OpenAI provider
* Anthropic provider
* Prompt builder
* CLI: init, validate, start, stop, status
* Local NDJSON logging

**Exit:** real LLM agents coordinating via CLI

---

## Phase 2.5 — Permissions & Safety (Week 6)

**Critical Phase**

* Permission model implementation
* TOOL_REQUEST parser (strict)
* User approval flow
* Audit logging
* `--allow` flags + `/allow` command

**Exit:** no tool runs without explicit permission

---

## Phase 3 — Memory & Context (Weeks 7–8)

* Token budgeting
* Recent turn limits
* Pinned facts
* Summary generation + invalidation
* Context assembly
* File working set + structural extraction

**Exit:** long sessions without token explosion

---

## Phase 4 — Tasks & Quality Gates (Weeks 9–10)

* Task graph + claiming
* Quality gates (shell, approval)
* File locking + stale lock cleanup
* Runtime escalation
* Budget alerts (80%)

**Exit:** multi-agent workflows with enforced quality

---

## Phase 5 — Polish & Release (Weeks 11–12)

* Crash recovery (incremental snapshots)
* Budget enforcement
* Status UX improvements
* Templates (pair, fullstack-dev)
* Documentation
* Security review

**Exit:** v1.0 release

---

## 4. Testing Strategy

* Unit tests: core, permissions, routing
* Integration tests: providers, tools
* E2E CLI tests
* Manual tests: macOS, Linux

Coverage target: >70%

---

## 5. Release Milestones

* **Week 6:** 0.5.0 Alpha
* **Week 10:** 0.9.0 Beta
* **Week 12:** 1.0.0 Production

---

## 6. Post-v1 Roadmap

### v1.1

* External memory (Supabase/Postgres)
* Session resumption
* Message tracing + replay
* Web dashboard

### v1.2

* Workflow DSL
* Message threading
* Attachments

---

**Document Status:** Final
