# Weave Multi-Agent CLI — Requirements (v1.1)

**Project:** Weave
**Type:** Model-agnostic, local-first multi-agent development CLI
**Status:** Final — Source of Truth for v1.0 implementation
**Last Updated:** February 10, 2026

---

## 1. Executive Summary

Weave is a local-first, model-agnostic CLI for orchestrating **user-defined teams of AI agents** working together on software development tasks. Each agent runs with its own context, model, permissions, and memory strategy. Coordination is explicit via message passing, task dependencies, and quality gates.

Weave prioritizes:

* **Safety-first execution** (no implicit shell, file, or git access)
* **User control** (YAML-as-code configuration, no auto-generated agents)
* **Provider agnosticism** (local and cloud models)
* **Observability** (logs, audit trail, status)
* **Predictable failure modes** (budgets, locks, explicit permissions)

v1.0 focuses on **core coordination + safety**. Advanced features (external memory, tracing, dashboards) are deferred to v1.1+.

---

## 2. Design Principles (Non-Negotiable)

1. **No magic** — every capability is explicit and inspectable
2. **No implicit execution** — tools require permission and approval
3. **Local-first** — works fully offline with local models
4. **Agents are data** — no blessed roles, no automatic team generation
5. **Failure is observable** — blocked, stalled, or failed agents are visible

---

## 3. Core Concepts

* **Agent**: Independent LLM instance with its own inbox, memory, permissions
* **Team**: A collection of agents defined in YAML
* **Provider**: LLM backend (OpenAI-compatible, OpenAI, Anthropic, local servers)
* **Message**: Explicit text communication between agents
* **Task**: Structured unit of work with dependencies
* **Quality Gate**: Check required before task completion
* **Permission**: Explicit authorization to use tools
* **Working Set**: Explicit list of files considered in-context

---

## 4. Functional Requirements

### 4.1 Agent System

**REQ-001: Agent Definition**

* Agents SHALL be defined in YAML
* Each agent SHALL define: `id`, `provider`, `model`, `prompt` or `promptFile`
* Agents SHALL have isolated context and memory
* Max agents per team (default): 4 (hard cap: 10)

**REQ-002: Provider Abstraction**

* Providers SHALL be pluggable via adapters
* Built-in adapters (v1):

  1. `openai_compatible` (primary)
  2. `openai`
  3. `anthropic`
* API keys MUST come from environment variables only
* Responses SHALL be normalized to a common internal format

---

### 4.2 Messaging & Turns

**REQ-003: Messaging (v1)**

* Explicit message passing only (no shared context)
* Supported routing syntax:

  * `@to(agentId): message`
  * `@broadcast: message`
  * `@reply-to:<msgId>: response`
* Messages are plain text only

**REQ-004: Routing Robustness**

* System SHALL attempt strict parse first
* On failure, system MAY attempt fuzzy parse
* If still invalid, system SHALL return structured error to agent

**REQ-005: Turn Model**

* Async-only communication (v1)
* System SHALL track agent state:

  * active, waiting, blocked, blocked_on_user, error
* Max turns per agent and per session SHALL be enforced

---

### 4.3 Memory & Context

**REQ-006: Memory Layers**
Each agent SHALL have layered memory:

1. System prompt + routing rules
2. Pinned facts
3. Latest summary
4. Recent turns (last N)
5. Current message

**REQ-007: Token Budgets**

* Each agent SHALL have a configurable token budget
* Provider-specific tokenizers SHOULD be used when available
* System SHALL warn when using heuristic estimation

**REQ-008: Summaries**

* Summaries SHALL be agent-generated
* Summaries SHALL be invalidated and regenerated when stale
* Invalidated summaries MUST NOT be injected into context

---

### 4.4 File Context Management

**REQ-009: Working Set (Mandatory)**

* Tasks MAY define an explicit `workingSet` of files
* Agents SHALL ignore files outside working set unless explicitly referenced
* Users MAY pin/unpin files at runtime

**REQ-010: File Discovery Rules**
Files may enter context only via:

1. Working set
2. Explicit message reference
3. Task outputs
4. Dependency imports from edited files

**REQ-011: Structural Extraction (No LLM Summaries)**

* Code files SHALL NOT be summarized by LLMs
* For TypeScript/JavaScript:

  * Prefer TypeScript compiler API for extraction
* Extract:

  * exports, function signatures, types, TODOs
* Enforce caps:

  * Max files per agent: 20
  * Max lines per section: 100

---

### 4.5 Tasks & Quality Gates

**REQ-012: Task Management**

* Tasks SHALL have: id, title, owner, status, deps, outputs
* Only one agent may claim a task
* Dependencies MUST be satisfied before claim

**REQ-013: Quality Gates**

* Gates run before task completion
* Gate types (v1):

  * shell_command
  * agent_approval
* Gate failure SHALL block completion with feedback

**REQ-014: Approval Safety**

* Agents SHALL NOT approve their own tasks
* Cyclic approval dependencies SHALL be rejected

---

### 4.6 Permissions & Tooling (Safety-Critical)

**REQ-015: Permission Model**

```yaml
permissions:
  shell: false
  fs_write: false
  fs_delete: false
  git: read_only
```

* Defaults: all disabled, git read_only
* Permissions may be granted via config, CLI flags, or REPL

**REQ-016: Tool Request Format (Strict)**

* Tool requests MUST be the only content in a message
* Canonical format:

```
---TOOL_REQUEST---
tool: shell
action: run
target: npm test
reason: verify test suite
---END_TOOL_REQUEST---
```

* Mixed prose + tool requests SHALL be rejected

**REQ-017: Tool Execution Flow**

1. Permission check
2. Allowlist or user approval
3. Execute
4. Return result to agent
5. Audit log

---

### 4.7 Locks & Safety

**REQ-018: Advisory File Locks**

* Locks SHALL be stored locally with pid + ttl
* On `weave start`, system SHALL clean stale locks
* Manual `/unlock <file>` command SHALL exist

---

### 4.8 Runtime Escalation

**REQ-019: Model Escalation**

* Users MAY escalate an agent to another model/provider at runtime
* Permissions SHALL NOT change during escalation
* System prompt SHALL be fully rebuilt and re-injected
* Escalation MAY be limited to N turns

---

### 4.9 Observability

**REQ-020: Logging**

* NDJSON logs for:

  * agent turns
  * messages
  * tool usage
  * errors

**REQ-021: Audit Trail**

* All tool usage SHALL be logged
* CLI command: `weave audit`

**REQ-022: Status Reporting**

* `weave status` SHALL show:

  * agent
  * status
  * last message age
  * turns used / max
  * pinned facts count

---

## 5. Budgets & Safety Limits

**REQ-023: Budgets**

* Max turns per agent
* Max turns per session
* Max tokens per minute

**REQ-024: Budget Alerts**

* At 80% session budget, system SHALL broadcast warning
* At 100%, system SHALL stop session gracefully

---

## 6. Out of Scope (v1.0)

* External memory (Supabase/Postgres)
* Message threading or priorities
* Workflow DSL
* Sync turn scheduling
* Web dashboard
* Embeddings or semantic search

---

## 7. Success Criteria (v1.0)

* Two-agent team runs safely with zero implicit execution
* Permissions prevent accidental repo damage
* Agents coordinate via tasks and messages
* Logs and audit fully explain system behavior
* Session failure modes are visible and recoverable

---

**Document Status:** Final
