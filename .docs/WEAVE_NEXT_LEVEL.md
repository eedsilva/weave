# Weave Next-Level Orchestration — Requirements

**Status:** Proposed  
**Target Version:** v1.2–v1.3  
**Authoritative Goal:** Enable LLM-driven delegation *without* implicit routing or loss of control

---

## 1. Problem Statement

Weave currently enforces strict, explicit message routing. This guarantees:

- Determinism
- Auditability
- Safety
- Replayability

However, this comes at the cost of **delegation ergonomics**:

- Agents cannot naturally decide *who should act next*
- All routing must be syntactically explicit
- Workflows feel rigid compared to Claude/Cursor-style systems

The goal of this proposal is to **add intelligent delegation** while preserving Weave’s core guarantees.

---

## 2. Non-Goals (Explicit)

This proposal does NOT aim to:

- Allow free-form or inferred routing
- Let LLMs execute tools or routing directly
- Introduce hidden retries or silent coercion
- Replace deterministic execution with emergent behavior
- Add a “manager agent” that controls the system implicitly

If any of the above are required, they belong in a different product.

---

## 3. Core Insight

Routing is **execution**, not reasoning.

Therefore:

- LLMs may *propose* delegation decisions
- The runtime must *validate and execute* those decisions
- Routing must remain explicit, logged, and inspectable

This requires a **Decision → Execution boundary**.

---

## 4. Proposed Concept: Delegation Intent

### 4.1 Definition

A **Delegation Intent** is a structured, machine-readable proposal emitted by an agent describing:

- Who should act next
- Why they should act
- What they should do

The intent is **not routing**.  
It is a **request for routing**.

---

### 4.2 Delegation Intent Schema (v1)

```json
{
  "type": "delegate",
  "from": "architect",
  "to": "builder",
  "reason": "implementation required",
  "message": "Please implement the TODO app using the agreed specification."
}
