import { describe, it, expect } from "vitest";
import { BaseAgent, MessageBus, MockProvider } from "../index.js";

describe("agent-to-agent message exchange", () => {
  it("two agents exchange messages via the bus", async () => {
    const bus = new MessageBus(["alice", "bob"]);
    const alice = new BaseAgent(
      "alice",
      bus,
      new MockProvider("@to(bob): hello from alice"),
      { maxTurns: 10, systemPrompt: "You are alice.", historySize: 5 }
    );
    const bob = new BaseAgent(
      "bob",
      bus,
      new MockProvider("@to(alice): got it"),
      { maxTurns: 10, systemPrompt: "You are bob.", historySize: 5 }
    );

    bus.post({
      fromAgentId: "bob",
      to: { type: "to", agentId: "alice" },
      body: "start",
    });

    await alice.runOneTurn();
    expect(bus.getInbox("bob")).toHaveLength(1);
    expect(bus.getInbox("bob")[0].body).toBe("hello from alice");
    expect(bus.getInbox("bob")[0].fromAgentId).toBe("alice");
    expect(alice.getTurnCount()).toBe(1);
    expect(alice.getStatus().status).toBe("waiting");

    await bob.runOneTurn();
    expect(bus.getInbox("alice")).toHaveLength(1);
    expect(bus.getInbox("alice")[0].body).toBe("got it");
    expect(bus.getInbox("alice")[0].fromAgentId).toBe("bob");
    expect(bob.getTurnCount()).toBe(1);
    expect(bob.getStatus().status).toBe("waiting");
  });

  it("falls back to broadcast when routing is invalid", async () => {
    const bus = new MessageBus(["alice", "bob"]);
    const alice = new BaseAgent(
      "alice",
      bus,
      new MockProvider("I suggest we build a tiny TODO service first."),
      { maxTurns: 10, systemPrompt: "You are alice.", historySize: 5 }
    );
    bus.post({
      fromAgentId: "bob",
      to: { type: "to", agentId: "alice" },
      body: "start",
    });

    await alice.runOneTurn();
    expect(bus.getInbox("bob")).toHaveLength(1);
    expect(bus.getInbox("bob")[0].body).toBe(
      "I suggest we build a tiny TODO service first."
    );
    expect(alice.getStatus().status).toBe("waiting");
    expect(alice.getStatus().lastError).toContain("Routing fallback used");
  });

  it("falls back to broadcast when @to points to unknown agent id", async () => {
    const bus = new MessageBus(["architect", "builder", "reviewer"]);
    const builder = new BaseAgent(
      "builder",
      bus,
      new MockProvider("@to(backend-dev): Implementing endpoints now."),
      {
        maxTurns: 10,
        systemPrompt: "You are builder.",
        historySize: 5,
        knownAgentIds: ["architect", "builder", "reviewer"],
      }
    );
    bus.post({
      fromAgentId: "architect",
      to: { type: "to", agentId: "builder" },
      body: "Please implement",
    });

    await builder.runOneTurn();
    expect(bus.getInbox("architect")).toHaveLength(1);
    expect(bus.getInbox("reviewer")).toHaveLength(1);
    expect(builder.getStatus().status).toBe("waiting");
    expect(builder.getStatus().lastError).toContain("Routing fallback used");
    expect(builder.getStatus().lastError).toContain("Unknown agent id");
  });

  it("falls back to broadcast when @reply-to references missing message id", async () => {
    const bus = new MessageBus(["architect", "builder"]);
    const architect = new BaseAgent(
      "architect",
      bus,
      new MockProvider("@reply-to:1: Here is my revised architecture."),
      { maxTurns: 10, systemPrompt: "You are architect.", historySize: 5 }
    );
    bus.post({
      fromAgentId: "builder",
      to: { type: "to", agentId: "architect" },
      body: "start",
    });

    await architect.runOneTurn();
    expect(bus.getInbox("builder")).toHaveLength(1);
    expect(bus.getInbox("builder")[0].body).toContain("Here is my revised architecture.");
    expect(architect.getStatus().status).toBe("waiting");
    expect(architect.getStatus().lastError).toContain("Routing fallback used");
    expect(architect.getStatus().lastError).toContain("No message found for reply-to");
  });
});
