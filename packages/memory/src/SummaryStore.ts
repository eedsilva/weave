/**
 * REQ-008: Agent-generated summaries. Invalidated summaries MUST NOT be injected into context.
 */

export interface SummaryStore {
  getSummary(agentId: string): string | undefined;
  setSummary(agentId: string, text: string): void;
  invalidate(agentId: string): void;
  isValid(agentId: string): boolean;
}

/**
 * In-memory summary store. Caller can persist to disk if needed.
 */
export function createSummaryStore(): SummaryStore {
  const summaries = new Map<string, string>();
  const valid = new Map<string, boolean>();

  return {
    getSummary(agentId: string): string | undefined {
      if (!valid.get(agentId)) return undefined;
      return summaries.get(agentId);
    },
    setSummary(agentId: string, text: string): void {
      summaries.set(agentId, text);
      valid.set(agentId, true);
    },
    invalidate(agentId: string): void {
      valid.set(agentId, false);
    },
    isValid(agentId: string): boolean {
      return valid.get(agentId) ?? false;
    },
  };
}
