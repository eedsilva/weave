import { describe, it, expect } from "vitest";
import { trimToLastNTurns, trimToTokenBudget } from "../trim.js";

describe("trimToLastNTurns", () => {
  it("returns full history when length <= N*2", () => {
    const history = [
      { role: "user", content: "u1" },
      { role: "assistant", content: "a1" },
    ];
    expect(trimToLastNTurns(history, 1)).toEqual(history);
    expect(trimToLastNTurns(history, 2)).toEqual(history);
  });

  it("returns last N*2 messages when history is longer", () => {
    const history = [
      { role: "user", content: "u1" },
      { role: "assistant", content: "a1" },
      { role: "user", content: "u2" },
      { role: "assistant", content: "a2" },
      { role: "user", content: "u3" },
      { role: "assistant", content: "a3" },
    ];
    const trimmed = trimToLastNTurns(history, 2);
    expect(trimmed).toHaveLength(4);
    expect(trimmed[0].content).toBe("u2");
    expect(trimmed[3].content).toBe("a3");
  });

  it("returns full history when N <= 0", () => {
    const history = [
      { role: "user", content: "u1" },
      { role: "assistant", content: "a1" },
    ];
    expect(trimToLastNTurns(history, 0)).toEqual(history);
  });
});

describe("trimToTokenBudget", () => {
  const countFn = (text: string) => Math.ceil(text.length / 4);

  it("returns empty when budget <= 0", () => {
    const history = [{ role: "user", content: "hello" }, { role: "assistant", content: "hi" }];
    expect(trimToTokenBudget(history, 0, countFn)).toEqual([]);
  });

  it("returns all when under budget", () => {
    const history = [
      { role: "user", content: "a" },
      { role: "assistant", content: "b" },
    ];
    expect(trimToTokenBudget(history, 10, countFn)).toEqual(history);
  });

  it("drops oldest messages until under budget", () => {
    const history = [
      { role: "user", content: "aaaa" },
      { role: "assistant", content: "bbbb" },
      { role: "user", content: "c" },
      { role: "assistant", content: "d" },
    ];
    const trimmed = trimToTokenBudget(history, 3, countFn);
    expect(trimmed.length).toBeLessThanOrEqual(history.length);
    expect(trimmed.map((m) => m.content)).toContain("c");
    expect(trimmed.map((m) => m.content)).toContain("d");
  });
});
