import type { AgentStatus } from "../types.js";
import type { ToolRequest, ToolRunResult } from "../tools/types.js";

/** One turn in history (REQ-006 recent turns layer). */
export interface TurnRecord {
  role: "user" | "assistant";
  content: string;
  messageId?: string;
}

/** Minimal provider interface used by BaseAgent. */
export interface LLMProvider {
  complete(context: ProviderContext): Promise<string>;
}

export interface ProviderContext {
  systemPrompt: string;
  messages: { role: string; content: string }[];
}

/** Facade for tool execution; on pending_approval caller sets blocked_on_user and stores pending. */
export interface ToolContext {
  run(request: ToolRequest): Promise<ToolRunResult>;
  setPending(request: ToolRequest): void;
  getPending(): ToolRequest | null;
}

/** Optional prompt builder: when set, BaseAgent uses buildContext layers (summary, working set, token trim). */
export interface BuildPromptResult {
  system: string;
  messages: { role: string; content: string }[];
}

/** Runtime config for BaseAgent (no dependency on @weave/config). */
export interface AgentRuntimeConfig {
  maxTurns: number;
  systemPrompt: string;
  historySize: number;
  routingRules?: string;
  toolContext?: ToolContext;
  /** When set, used to build system + messages (REQ-006 layers, token trim, summary, working set). */
  buildPromptLayers?: (
    recentTurns: { role: string; content: string }[],
    currentMessage: string
  ) => BuildPromptResult;
  /** REQ-023: Token counting and rate-limit check. If checkBudget(estimated) returns false, turn is skipped. */
  countTokensFn?: (text: string) => number;
  checkBudget?: (requestTokens: number) => boolean;
  recordTokens?: (tokens: number) => void;
  /** When set, @to(agentId) is validated; unknown ids cause a clear error instead of dropping the message. */
  knownAgentIds?: string[];
  /** Called after a successful routing post (for logging). */
  onTurnComplete?: (
    agentId: string,
    response: string,
    target: { type: string; agentId?: string; msgId?: string },
    body: string
  ) => void;
  /** Called when routing fails (parse error or unknown agent id). */
  onRoutingError?: (agentId: string, error: string) => void;
}

/** Snapshot for status reporting (REQ-022: status, last message age, turns). */
export interface AgentContext {
  agentId: string;
  status: AgentStatus;
  turnCount: number;
  maxTurns: number;
  lastMessageAt?: Date;
  lastError?: string;
  /** Set when status is blocked_on_user (pending user approval). */
  pendingToolRequest?: ToolRequest;
}
