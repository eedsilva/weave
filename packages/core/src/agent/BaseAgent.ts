import type { MessageBus } from "../messaging/bus.js";
import { parseRoute } from "../messaging/routing.js";
import { parseToolRequest } from "../tools/parser.js";
import type { AgentStatus } from "../types.js";
import type { AgentContext, AgentRuntimeConfig, LLMProvider, TurnRecord } from "./types.js";

const DEFAULT_ROUTING_RULES =
  "Reply with exactly one line: @to(agentId): message, @broadcast: message, or @reply-to:<msgId>: response.";

/**
 * Agent that consumes from the bus, calls the provider, parses routing, and posts back. REQ-005, REQ-006.
 */
export class BaseAgent {
  private readonly agentId: string;
  private readonly bus: MessageBus;
  private readonly provider: LLMProvider;
  private readonly config: AgentRuntimeConfig;
  private status: AgentStatus = "waiting";
  private turnCount = 0;
  private lastMessageAt: Date | undefined;
  private lastError: string | undefined;
  private readonly history: TurnRecord[] = [];

  constructor(
    agentId: string,
    bus: MessageBus,
    provider: LLMProvider,
    config: AgentRuntimeConfig
  ) {
    this.agentId = agentId;
    this.bus = bus;
    this.provider = provider;
    this.config = config;
  }

  /**
   * Run one turn: drain inbox, call provider, parse, post to bus. Enforces maxTurns.
   */
  async runOneTurn(): Promise<void> {
    if (this.turnCount >= this.config.maxTurns) {
      this.status = "waiting";
      return;
    }

    const messages = this.bus.drainInbox(this.agentId);
    if (messages.length === 0) {
      this.status = "waiting";
      return;
    }

    this.status = "active";
    this.lastMessageAt = new Date();

    const currentContent = messages.map((m) => m.body).join("\n\n");
    const recentTurns = this.history
      .slice(-this.config.historySize)
      .map((t) => ({ role: t.role, content: t.content }));

    let systemPrompt: string;
    let providerMessages: { role: string; content: string }[];
    if (this.config.buildPromptLayers) {
      const built = this.config.buildPromptLayers(recentTurns, currentContent);
      systemPrompt = built.system;
      providerMessages = built.messages;
    } else {
      systemPrompt =
        (this.config.systemPrompt ?? "") +
        "\n\n" +
        (this.config.routingRules ?? DEFAULT_ROUTING_RULES);
      providerMessages = [...recentTurns, { role: "user", content: currentContent }];
    }

    const countFn = this.config.countTokensFn;
    if (countFn && this.config.checkBudget) {
      const requestTokens =
        countFn(systemPrompt) + providerMessages.reduce((s, m) => s + countFn(m.content), 0);
      if (!this.config.checkBudget(requestTokens)) {
        this.bus.post({
          fromAgentId: this.agentId,
          to: { type: "to", agentId: this.agentId },
          body: "Session rate limit (tokens per minute) exceeded; turn skipped.",
        });
        this.status = "waiting";
        return;
      }
    }

    let response: string;
    try {
      response = await this.provider.complete({
        systemPrompt,
        messages: providerMessages,
      });
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.status = "error";
      return;
    }

    if (countFn && this.config.recordTokens) {
      const requestTokens =
        countFn(systemPrompt) + providerMessages.reduce((s, m) => s + countFn(m.content), 0);
      const responseTokens = countFn(response);
      this.config.recordTokens(requestTokens + responseTokens);
    }

    const toolParse = parseToolRequest(response);
    if (toolParse.ok && this.config.toolContext) {
      const result = await this.config.toolContext.run(toolParse.request);
      if (result.status === "pending_approval") {
        this.config.toolContext.setPending(toolParse.request);
        this.status = "blocked_on_user";
        return;
      }
      const msg =
        result.status === "denied"
          ? `Tool denied: ${result.error ?? "unknown"}`
          : `Tool result: ${result.error !== undefined ? result.error : result.output ?? "ok"}`;
      this.history.push({ role: "user", content: currentContent });
      this.history.push({ role: "assistant", content: response });
      this.bus.post({
        fromAgentId: this.agentId,
        to: { type: "to", agentId: this.agentId },
        body: msg,
      });
      this.turnCount++;
      this.lastError = undefined;
      this.status = "waiting";
      if (this.history.length > this.config.historySize * 2) {
        this.history.splice(0, this.history.length - this.config.historySize * 2);
      }
      return;
    }
    if (toolParse.ok && !this.config.toolContext) {
      this.lastError = "Tool request present but no tool runner configured";
      this.status = "error";
      this.history.push({ role: "user", content: currentContent });
      this.history.push({ role: "assistant", content: response });
      this.turnCount++;
      return;
    }
    if (!toolParse.ok) {
      if (toolParse.reason !== "missing_delimiters") {
        this.lastError = toolParse.reason;
        this.status = "error";
        this.history.push({ role: "user", content: currentContent });
        this.history.push({ role: "assistant", content: response });
        this.turnCount++;
        return;
      }
      // No tool block — proceed to routing
    }

    const parsed = parseRoute(response);
    if (!parsed.ok) {
      this.config.onRoutingError?.(this.agentId, parsed.error);
      const fallbackBody = response.trim();
      if (fallbackBody.length > 0) {
        const fallbackTarget = { type: "broadcast" as const };
        this.config.onTurnComplete?.(this.agentId, response, fallbackTarget, fallbackBody);
        this.bus.post({
          fromAgentId: this.agentId,
          to: fallbackTarget,
          body: fallbackBody,
        });
        this.history.push({ role: "user", content: currentContent });
        this.history.push({ role: "assistant", content: response });
        this.turnCount++;
        this.lastError = `Routing fallback used: ${parsed.error}`;
        this.status = "waiting";
        if (this.history.length > this.config.historySize * 2) {
          this.history.splice(0, this.history.length - this.config.historySize * 2);
        }
        return;
      }
      this.lastError = parsed.error;
      this.status = "error";
      this.history.push({ role: "user", content: currentContent });
      this.history.push({ role: "assistant", content: response });
      this.turnCount++;
      return;
    }

    if (
      parsed.target.type === "to" &&
      this.config.knownAgentIds &&
      !this.config.knownAgentIds.includes(parsed.target.agentId)
    ) {
      const exampleTarget =
        this.config.knownAgentIds.find((id) => id !== this.agentId) ??
        this.config.knownAgentIds[0] ??
        "agentId";
      const err = `Unknown agent id "${parsed.target.agentId}". Valid ids: ${this.config.knownAgentIds.join(", ")}. Fix the routing line (e.g. @to(${exampleTarget}): message).`;
      this.config.onRoutingError?.(this.agentId, err);
      const fallbackBody = response.trim();
      if (fallbackBody.length > 0) {
        const fallbackTarget = { type: "broadcast" as const };
        this.config.onTurnComplete?.(this.agentId, response, fallbackTarget, fallbackBody);
        this.bus.post({
          fromAgentId: this.agentId,
          to: fallbackTarget,
          body: fallbackBody,
        });
        this.history.push({ role: "user", content: currentContent });
        this.history.push({ role: "assistant", content: response });
        this.turnCount++;
        this.lastError = `Routing fallback used: ${err}`;
        this.status = "waiting";
        if (this.history.length > this.config.historySize * 2) {
          this.history.splice(0, this.history.length - this.config.historySize * 2);
        }
        return;
      }
      this.lastError = err;
      this.status = "error";
      this.history.push({ role: "user", content: currentContent });
      this.history.push({ role: "assistant", content: response });
      this.turnCount++;
      return;
    }

    if (parsed.target.type === "reply-to") {
      const original = this.bus.getMessage(parsed.target.msgId);
      if (!original) {
        const exampleTarget =
          this.config.knownAgentIds?.find((id) => id !== this.agentId) ??
          this.config.knownAgentIds?.[0] ??
          "agentId";
        const err = `No message found for reply-to: "${parsed.target.msgId}". Use @to(agentId): for handoff (e.g. @to(${exampleTarget}): your message).`;
        this.config.onRoutingError?.(this.agentId, err);
        const fallbackBody = response.trim();
        if (fallbackBody.length > 0) {
          const fallbackTarget = { type: "broadcast" as const };
          this.config.onTurnComplete?.(this.agentId, response, fallbackTarget, fallbackBody);
          this.bus.post({
            fromAgentId: this.agentId,
            to: fallbackTarget,
            body: fallbackBody,
          });
          this.history.push({ role: "user", content: currentContent });
          this.history.push({ role: "assistant", content: response });
          this.turnCount++;
          this.lastError = `Routing fallback used: ${err}`;
          this.status = "waiting";
          if (this.history.length > this.config.historySize * 2) {
            this.history.splice(0, this.history.length - this.config.historySize * 2);
          }
          return;
        }
        this.lastError = err;
        this.status = "error";
        this.history.push({ role: "user", content: currentContent });
        this.history.push({ role: "assistant", content: response });
        this.turnCount++;
        return;
      }
    }

    this.config.onTurnComplete?.(this.agentId, response, parsed.target, parsed.body);

    const postPayload = {
      fromAgentId: this.agentId,
      to: parsed.target,
      body: parsed.body,
      ...(parsed.target.type === "reply-to" && { replyToMsgId: parsed.target.msgId }),
    };
    this.bus.post(postPayload);

    this.history.push({ role: "user", content: currentContent });
    this.history.push({ role: "assistant", content: response });
    this.turnCount++;
    this.lastError = undefined;
    this.status = "waiting";

    if (this.history.length > this.config.historySize * 2) {
      this.history.splice(0, this.history.length - this.config.historySize * 2);
    }
  }

  getStatus(): AgentContext {
    const ctx: AgentContext = {
      agentId: this.agentId,
      status: this.status,
      turnCount: this.turnCount,
      maxTurns: this.config.maxTurns,
    };
    if (this.lastMessageAt !== undefined) ctx.lastMessageAt = this.lastMessageAt;
    if (this.lastError !== undefined) ctx.lastError = this.lastError;
    const pending = this.config.toolContext?.getPending();
    if (pending !== undefined && pending !== null) ctx.pendingToolRequest = pending;
    return ctx;
  }

  getTurnCount(): number {
    return this.turnCount;
  }
}
