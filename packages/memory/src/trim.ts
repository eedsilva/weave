/**
 * REQ-006: Recent turn limits. Keep only the last N turns (user + assistant pairs).
 */

export interface TurnLike {
  role: string;
  content: string;
}

/**
 * Returns the last N turns. One turn = one user message plus one assistant message (by index order).
 * If history length is odd, the first message is treated as starting a turn.
 */
export function trimToLastNTurns<T extends TurnLike>(
  history: T[],
  N: number
): T[] {
  if (N <= 0 || history.length <= N * 2) return history;
  return history.slice(-N * 2);
}

/**
 * Trim history until total token count of concatenated content is <= budget.
 * Uses countTokens for each message; removes oldest messages first.
 */
export function trimToTokenBudget<T extends TurnLike>(
  history: T[],
  budget: number,
  countTokensFn: (text: string) => number
): T[] {
  if (budget <= 0) return [];
  let total = 0;
  let start = history.length;
  for (let i = history.length - 1; i >= 0; i--) {
    total += countTokensFn(history[i].content);
    if (total > budget) {
      start = i + 1;
      break;
    }
    start = i;
  }
  return history.slice(start);
}
