import { describe, it, expect } from "vitest";
import { createSummaryStore } from "../SummaryStore.js";

describe("SummaryStore", () => {
  it("getSummary returns undefined when never set", () => {
    const store = createSummaryStore();
    expect(store.getSummary("agent1")).toBeUndefined();
  });

  it("setSummary and getSummary round-trip", () => {
    const store = createSummaryStore();
    store.setSummary("agent1", "The user asked about X.");
    expect(store.getSummary("agent1")).toBe("The user asked about X.");
    expect(store.isValid("agent1")).toBe(true);
  });

  it("invalidate makes getSummary return undefined", () => {
    const store = createSummaryStore();
    store.setSummary("agent1", "Summary.");
    store.invalidate("agent1");
    expect(store.getSummary("agent1")).toBeUndefined();
    expect(store.isValid("agent1")).toBe(false);
  });

  it("setSummary after invalidate makes summary valid again", () => {
    const store = createSummaryStore();
    store.setSummary("agent1", "Old.");
    store.invalidate("agent1");
    store.setSummary("agent1", "New.");
    expect(store.getSummary("agent1")).toBe("New.");
    expect(store.isValid("agent1")).toBe(true);
  });

  it("isValid returns false for unknown agent", () => {
    const store = createSummaryStore();
    expect(store.isValid("unknown")).toBe(false);
  });
});
