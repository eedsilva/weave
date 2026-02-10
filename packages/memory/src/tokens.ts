/**
 * REQ-006, REQ-007: Token counting. Provider-specific tokenizers SHOULD be used when available;
 * SHALL warn when using heuristic estimation.
 */

export interface CountTokensResult {
  count: number;
  warned?: boolean;
}

/**
 * Count tokens in text. Uses heuristic (chars/4) when provider-specific tokenizer is not available;
 * sets warned: true in that case per REQ-007.
 */
export function countTokens(
  text: string,
  _modelOrEncoding?: string
): CountTokensResult {
  // Heuristic: ~4 chars per token for English. No tiktoken dependency for v1.
  const count = Math.ceil(text.length / 4);
  return { count, warned: true };
}
