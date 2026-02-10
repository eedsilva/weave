import { describe, it, expect, vi, afterEach } from "vitest";
import { BudgetTracker } from "../BudgetTracker.js";

describe("BudgetTracker", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("wouldExceedAgentBudget returns false when no limit set", () => {
    const tracker = new BudgetTracker();
    expect(tracker.wouldExceedAgentBudget(10000)).toBe(false);
  });

  it("wouldExceedAgentBudget returns true when over limit", () => {
    const tracker = new BudgetTracker({ maxTokensPerAgent: 100 });
    expect(tracker.wouldExceedAgentBudget(150)).toBe(true);
    expect(tracker.wouldExceedAgentBudget(100)).toBe(false);
  });

  it("wouldExceedSessionBudget reflects recordRequest", () => {
    const tracker = new BudgetTracker({ maxTokensPerSession: 50 });
    expect(tracker.wouldExceedSessionBudget(30)).toBe(false);
    tracker.recordRequest(30);
    expect(tracker.wouldExceedSessionBudget(25)).toBe(true);
    expect(tracker.getSessionTokens()).toBe(30);
  });

  it("wouldExceedMinuteRate returns false when no limit set", () => {
    const tracker = new BudgetTracker();
    expect(tracker.wouldExceedMinuteRate(1000)).toBe(false);
  });

  it("wouldExceedMinuteRate enforces rolling window", () => {
    vi.useFakeTimers();
    const tracker = new BudgetTracker({
      maxTokensPerMinute: 100,
      countTokensFn: () => 1,
    });
    expect(tracker.wouldExceedMinuteRate(50)).toBe(false);
    tracker.recordRequest(50);
    expect(tracker.wouldExceedMinuteRate(51)).toBe(true);
    vi.advanceTimersByTime(61_000);
    expect(tracker.wouldExceedMinuteRate(50)).toBe(false);
  });

  it("countWithConfig uses custom countTokensFn when provided", () => {
    const tracker = new BudgetTracker({
      countTokensFn: (text) => text.length,
    });
    expect(tracker.countWithConfig("hello")).toBe(5);
  });
});
