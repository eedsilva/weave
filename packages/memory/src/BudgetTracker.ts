/**
 * REQ-006: Token budget enforcement. Tracks per-agent, per-session, and per-minute limits.
 */

import { countTokens, type CountTokensResult } from "./tokens.js";

export interface BudgetTrackerOptions {
  maxTokensPerAgent?: number;
  maxTokensPerSession?: number;
  maxTokensPerMinute?: number;
  countTokensFn?: (text: string) => number;
}

interface TimestampedTokens {
  ts: number;
  tokens: number;
}

export class BudgetTracker {
  private readonly maxTokensPerAgent: number;
  private readonly maxTokensPerSession: number;
  private readonly maxTokensPerMinute: number;
  private readonly countTokensFn: (text: string) => number;
  private sessionTokens = 0;
  private readonly minuteHistory: TimestampedTokens[] = [];

  constructor(options: BudgetTrackerOptions = {}) {
    this.maxTokensPerAgent = options.maxTokensPerAgent ?? 0;
    this.maxTokensPerSession = options.maxTokensPerSession ?? 0;
    this.maxTokensPerMinute = options.maxTokensPerMinute ?? 0;
    this.countTokensFn =
      options.countTokensFn ??
      ((text: string) => countTokens(text).count);
  }

  /**
   * Returns token count for text and whether a heuristic warning was raised.
   */
  count(text: string, model?: string): CountTokensResult {
    return countTokens(text, model);
  }

  /**
   * Count tokens using the configured countTokensFn (for session/minute checks).
   */
  countWithConfig(text: string): number {
    return this.countTokensFn(text);
  }

  /**
   * Check if adding this context would exceed agent budget. Returns true if within limit or no limit set.
   */
  wouldExceedAgentBudget(contextTokens: number): boolean {
    if (this.maxTokensPerAgent <= 0) return false;
    return contextTokens > this.maxTokensPerAgent;
  }

  /**
   * Check if adding this request would exceed session budget.
   */
  wouldExceedSessionBudget(additionalTokens: number): boolean {
    if (this.maxTokensPerSession <= 0) return false;
    return this.sessionTokens + additionalTokens > this.maxTokensPerSession;
  }

  /**
   * Check if adding this request would exceed per-minute rate limit.
   */
  wouldExceedMinuteRate(additionalTokens: number): boolean {
    if (this.maxTokensPerMinute <= 0) return false;
    const now = Date.now();
    const oneMinuteAgo = now - 60_000;
    const recent = this.minuteHistory.filter((h) => h.ts >= oneMinuteAgo);
    const totalInMinute = recent.reduce((s, h) => s + h.tokens, 0);
    return totalInMinute + additionalTokens > this.maxTokensPerMinute;
  }

  /**
   * Record a request for session and per-minute tracking. Call after sending to provider.
   */
  recordRequest(tokens: number): void {
    this.sessionTokens += tokens;
    this.minuteHistory.push({ ts: Date.now(), tokens });
    const oneMinuteAgo = Date.now() - 60_000;
    while (this.minuteHistory.length > 0 && this.minuteHistory[0].ts < oneMinuteAgo) {
      this.minuteHistory.shift();
    }
  }

  getSessionTokens(): number {
    return this.sessionTokens;
  }
}
