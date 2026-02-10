/**
 * REQ-006: Assembles context layers into a single system string and message array.
 * No LLM call; no token counting here.
 *
 * Layer order: System + routing rules → Pinned facts → (Valid) Summary → Working set context → Recent turns → Current message.
 * Caller MUST pass latestSummary only when the summary is valid (not invalidated); invalidated summaries MUST NOT be injected (REQ-008).
 */
export interface PromptLayers {
  systemPrompt?: string;
  routingRules?: string;
  pinnedFacts?: string[] | string;
  /** Only include when summary is valid (not invalidated). Omit when invalid. */
  latestSummary?: string;
  /** Structural extraction of working set files (REQ-009, REQ-011). */
  workingSetContext?: string;
  recentTurns?: { role: string; content: string }[];
  currentMessage?: string;
}

/**
 * Builds system block (system prompt + routing rules + pinned facts + summary + working set context)
 * and returns messages array for provider: system as first element or separate, then recent turns, then current as user.
 */
export function buildContext(layers: PromptLayers): {
  system: string;
  messages: { role: string; content: string }[];
} {
  const systemParts: string[] = [];
  if (layers.systemPrompt) systemParts.push(layers.systemPrompt);
  if (layers.routingRules) systemParts.push(layers.routingRules);
  const pinned =
    layers.pinnedFacts === undefined
      ? ""
      : Array.isArray(layers.pinnedFacts)
        ? layers.pinnedFacts.join("\n")
        : layers.pinnedFacts;
  if (pinned) systemParts.push("Pinned facts:\n" + pinned);
  if (layers.latestSummary) systemParts.push("Summary:\n" + layers.latestSummary);
  if (layers.workingSetContext) systemParts.push("Relevant files (structure only):\n" + layers.workingSetContext);
  const system = systemParts.join("\n\n");

  const messages = [...(layers.recentTurns ?? [])];
  if (layers.currentMessage) {
    messages.push({ role: "user", content: layers.currentMessage });
  }
  return { system, messages };
}
