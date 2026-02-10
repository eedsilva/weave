import { describe, it, expect } from "vitest";
import { countTokens } from "../tokens.js";

describe("countTokens", () => {
  it("returns heuristic count and warned true", () => {
    const result = countTokens("hello");
    expect(result.count).toBeGreaterThanOrEqual(1);
    expect(result.warned).toBe(true);
  });

  it("uses ~4 chars per token heuristic", () => {
    const result = countTokens("a".repeat(8));
    expect(result.count).toBe(2);
  });

  it("rounds up for partial token", () => {
    expect(countTokens("a".repeat(5)).count).toBe(2);
    expect(countTokens("a".repeat(4)).count).toBe(1);
  });

  it("returns 0 for empty string", () => {
    expect(countTokens("").count).toBe(0);
  });
});
