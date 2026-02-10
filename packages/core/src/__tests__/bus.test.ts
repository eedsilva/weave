import { describe, it, expect } from "vitest";
import { MessageBus } from "../messaging/bus.js";

describe("MessageBus", () => {
  it("delivers @to(agentId) to that agent inbox only", () => {
    const bus = new MessageBus(["alice", "bob"]);
    bus.post({
      fromAgentId: "alice",
      to: { type: "to", agentId: "bob" },
      body: "hi bob",
    });
    expect(bus.getInbox("bob")).toHaveLength(1);
    expect(bus.getInbox("bob")[0].body).toBe("hi bob");
    expect(bus.getInbox("alice")).toHaveLength(0);
  });

  it("delivers @broadcast to all other agents", () => {
    const bus = new MessageBus(["alice", "bob", "carol"]);
    bus.post({
      fromAgentId: "alice",
      to: { type: "broadcast" },
      body: "hello everyone",
    });
    expect(bus.getInbox("alice")).toHaveLength(0);
    expect(bus.getInbox("bob")).toHaveLength(1);
    expect(bus.getInbox("carol")).toHaveLength(1);
    expect(bus.getInbox("bob")[0].body).toBe("hello everyone");
  });

  it("delivers @reply-to to sender of original message", () => {
    const bus = new MessageBus(["alice", "bob"]);
    const first = bus.post({
      fromAgentId: "alice",
      to: { type: "to", agentId: "bob" },
      body: "please fix this",
    });
    bus.post({
      fromAgentId: "bob",
      to: { type: "reply-to", msgId: first.id },
      body: "done",
    });
    expect(bus.getInbox("alice")).toHaveLength(1);
    expect(bus.getInbox("alice")[0].body).toBe("done");
    expect(bus.getInbox("bob")).toHaveLength(1);
  });

  it("assigns id and createdAt when not provided", () => {
    const bus = new MessageBus(["alice", "bob"]);
    const msg = bus.post({
      fromAgentId: "alice",
      to: { type: "to", agentId: "bob" },
      body: "hi",
    });
    expect(msg.id).toBeDefined();
    expect(msg.id.startsWith("msg_")).toBe(true);
    expect(msg.createdAt).toBeInstanceOf(Date);
  });

  it("drainInbox removes and returns messages", () => {
    const bus = new MessageBus(["alice", "bob"]);
    bus.post({
      fromAgentId: "bob",
      to: { type: "to", agentId: "alice" },
      body: "one",
    });
    bus.post({
      fromAgentId: "bob",
      to: { type: "to", agentId: "alice" },
      body: "two",
    });
    const drained = bus.drainInbox("alice");
    expect(drained).toHaveLength(2);
    expect(bus.getInbox("alice")).toHaveLength(0);
  });

  it("getMessage returns posted message by id", () => {
    const bus = new MessageBus(["alice", "bob"]);
    const msg = bus.post({
      fromAgentId: "alice",
      to: { type: "to", agentId: "bob" },
      body: "hi",
    });
    expect(bus.getMessage(msg.id)).toEqual(msg);
    expect(bus.getMessage("nonexistent")).toBeUndefined();
  });

  it("reply-to with unknown msgId does not deliver to any inbox", () => {
    const bus = new MessageBus(["alice", "bob"]);
    bus.post({
      fromAgentId: "bob",
      to: { type: "reply-to", msgId: "nonexistent" },
      body: "reply",
    });
    expect(bus.getInbox("alice")).toHaveLength(0);
    expect(bus.getInbox("bob")).toHaveLength(0);
  });
});
