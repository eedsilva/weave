import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { loadConfig } from "@weave/config";
import { PermissionResolver, type PermissionSet } from "@weave/permissions";
import {
  BaseAgent,
  MessageBus,
  runTool,
  buildContext,
  extractStructural,
  formatExtractedSections,
  AdvisoryLockStore,
  type AgentRuntimeConfig,
  type LLMProvider,
  type ProviderContext,
  type ToolContext,
  type ToolRequest,
} from "@weave/core";
import { countTokens, createSummaryStore, trimToTokenBudget, BudgetTracker } from "@weave/memory";
import { getProvider, type Provider } from "@weave/providers";
import { createLogger, createAuditLogger, writeFileAtomic } from "@weave/storage";

const STATE_FILE = ".weave/state.json";
const LOG_FILE = "logs.ndjson";
const AUDIT_FILE = ".weave/audit.ndjson";
const LOCKS_FILE = ".weave/locks.json";

function buildRoutingRules(agentIds: string[]): string {
  const ids = agentIds.join(", ");
  return (
    `Reply with a routing line. Valid agent IDs: ${ids}. ` +
    "Prefer @to(agentId): message for handoff. Use @broadcast: message for all. " +
    "Avoid @reply-to unless you have an actual prior message id. " +
    "Start with the routing line; the rest is the message body."
  );
}

function wrapProvider(provider: Provider, model: string): LLMProvider {
  return {
    async complete(context: ProviderContext): Promise<string> {
      const messages = [
        { role: "system", content: context.systemPrompt },
        ...context.messages,
      ];
      const response = await provider.complete({ model, messages });
      return response.content;
    },
  };
}

function createToolContext(
  agentId: string,
  permissions: PermissionSet,
  cwd: string,
  auditFilePath: string
): ToolContext {
  const auditLogger = createAuditLogger(auditFilePath);
  let pending: ToolRequest | null = null;
  return {
    async run(request: ToolRequest) {
      const result = await runTool(request, permissions, {
        agentId,
        cwd,
        auditLog: (entry) => auditLogger.logToolAttempt(entry),
      });
      if (result.status === "pending_approval") {
        pending = request;
      }
      return result;
    },
    setPending(request: ToolRequest) {
      pending = request;
    },
    getPending() {
      return pending;
    },
  };
}

/** Build permission overlay from CLI --allow flags (e.g. shell, fs_write, git). */
function cliAllowToOverlay(allow: string[]): { shell?: boolean; fs_write?: boolean; fs_delete?: boolean; git?: "none" | "read_only" | "full" } {
  const overlay: { shell?: boolean; fs_write?: boolean; fs_delete?: boolean; git?: "none" | "read_only" | "full" } = {};
  for (const a of allow) {
    const key = a.trim().toLowerCase();
    if (key === "shell") overlay.shell = true;
    else if (key === "fs_write") overlay.fs_write = true;
    else if (key === "fs_delete") overlay.fs_delete = true;
    else if (key === "git") overlay.git = "full";
    else if (key === "git_read_only") overlay.git = "read_only";
    else if (key === "git_none") overlay.git = "none";
  }
  return overlay;
}

export async function runStart(
  cwd: string,
  configPath: string,
  allowFlags: string[] = []
): Promise<void> {
  const path = resolve(cwd, configPath);
  let result;
  try {
    result = await loadConfig(path);
  } catch (err) {
    console.error("Config error:", err);
    process.exit(1);
  }

  const { config, providersById } = result;
  const agentIds = config.team.agents.map((a) => a.id);
  const bus = new MessageBus(agentIds);

  const statePath = resolve(cwd, STATE_FILE);
  await mkdir(dirname(statePath), { recursive: true });
  const auditPath = resolve(cwd, AUDIT_FILE);

  // REQ-018: Clean stale locks on weave start
  const locksPath = resolve(cwd, LOCKS_FILE);
  const lockStore = new AdvisoryLockStore({ resolvePath: (p) => resolve(cwd, p) });
  try {
    const locksRaw = await readFile(locksPath, "utf-8");
    lockStore.loadFrom(JSON.parse(locksRaw) as { path: string; pid: number; ttlSeconds: number; createdAt: string }[]);
  } catch {
    // no locks file
  }
  lockStore.cleanStale();
  await writeFileAtomic(locksPath, JSON.stringify(lockStore.serialize(), null, 2), "utf-8");

  type AgentState = {
    status?: string;
    lastMessageAt?: string;
    turnCount?: number;
    maxTurns?: number;
    pinnedFactsCount?: number;
    pendingToolRequest?: ToolRequest;
    lastToolResult?: string;
    summary?: string;
    summaryValid?: boolean;
    lastError?: string;
    escalatedProvider?: string;
    escalatedModel?: string;
    escalationTurnsRemaining?: number;
  };
  type StateFile = { agents: Record<string, AgentState> };
  let priorState: StateFile | null = null;
  for (const p of [statePath, statePath + ".bak"]) {
    try {
      const raw = await readFile(p, "utf-8");
      priorState = JSON.parse(raw) as StateFile;
      if (p === statePath + ".bak") {
        console.log("Recovered state from .weave/state.json.bak (primary was missing or invalid).");
      }
      break;
    } catch {
      // try next path
    }
  }
  const summaryStore = createSummaryStore();
  if (priorState?.agents) {
    for (const id of agentIds) {
      const ag = priorState.agents[id];
      const lastToolResult = ag?.lastToolResult;
      if (lastToolResult) {
        bus.post({
          fromAgentId: id,
          to: { type: "to", agentId: id },
          body: `Tool result: ${lastToolResult}`,
        });
      }
      if (ag?.summary !== undefined) {
        summaryStore.setSummary(id, ag.summary);
        if (ag.summaryValid === false) summaryStore.invalidate(id);
      }
    }
  }

  const permissionResolver = new PermissionResolver(allowFlags.length > 0 ? cliAllowToOverlay(allowFlags) : undefined);

  const sessionMaxTurns = config.session?.maxTurns ?? 200;
  const maxTokensPerMinute = config.session?.maxTokensPerMinute ?? 0;
  const routingRules = buildRoutingRules(agentIds);
  const budgetTrackerOpts: { maxTokensPerMinute?: number; countTokensFn: (text: string) => number } = {
    countTokensFn: (text) => countTokens(text).count,
  };
  if (maxTokensPerMinute > 0) budgetTrackerOpts.maxTokensPerMinute = maxTokensPerMinute;
  const budgetTracker = new BudgetTracker(budgetTrackerOpts);
  const workingSetPathsByAgent = new Map(
    config.team.agents.map((a) => [a.id, a.workingSet ?? []])
  );

  function buildWorkingSetContext(agentId: string): string {
    const paths = workingSetPathsByAgent.get(agentId) ?? [];
    const parts: string[] = [];
    for (const p of paths) {
      const fullPath = resolve(cwd, p);
      try {
        const sections = extractStructural(fullPath);
        if (sections.length > 0) {
          parts.push(`# ${p}\n${formatExtractedSections(sections)}`);
        }
      } catch {
        // skip missing or unparseable files
      }
    }
    return parts.join("\n\n");
  }

  const agents: BaseAgent[] = [];
  const logPath = resolve(cwd, LOG_FILE);
  const logger = createLogger(logPath);

  if (agentIds.length > 0) {
    bus.post({
      fromAgentId: agentIds[0],
      to: { type: "to", agentId: agentIds[0] },
      body: "Start the session.",
    });
  }

  for (const agentConfig of config.team.agents) {
    const priorAgent = priorState?.agents[agentConfig.id];
    const effectiveProviderId = priorAgent?.escalatedProvider ?? agentConfig.provider;
    const effectiveModel = priorAgent?.escalatedModel ?? agentConfig.model;
    const providerConfig = providersById.get(effectiveProviderId);
    if (!providerConfig) {
      console.error(`Unknown provider: ${effectiveProviderId}`);
      process.exit(1);
    }
    const provider = getProvider(providerConfig);
    const systemPrompt = agentConfig.prompt
      ? agentConfig.prompt
      : agentConfig.promptFile
        ? await readFile(agentConfig.promptFile, "utf-8")
        : "";
    const basePermissions: PermissionSet = agentConfig.permissions ?? {
      shell: false,
      fs_write: false,
      fs_delete: false,
      git: "read_only",
    };
    const permissions = permissionResolver.resolveForAgent(agentConfig.id, basePermissions);
    const toolContext = createToolContext(
      agentConfig.id,
      permissions,
      cwd,
      auditPath
    );
    const agentId = agentConfig.id;
    const tokenBudget = agentConfig.tokenBudget;
    const runtimeConfig: AgentRuntimeConfig = {
      maxTurns: agentConfig.maxTurns ?? 50,
      systemPrompt,
      historySize: 10,
      toolContext,
      knownAgentIds: agentIds,
      onTurnComplete(fromAgentId, _response, target, body) {
        const targetDesc =
          target.type === "to"
            ? target.agentId
            : target.type === "broadcast"
              ? "broadcast"
              : `reply-to:${target.msgId ?? ""}`;
        logger.logRouting(fromAgentId, target.type, target.agentId ?? target.msgId, body);
        console.log(`  ${fromAgentId} -> ${targetDesc}: ${body.slice(0, 80)}${body.length > 80 ? "..." : ""}`);
      },
      onRoutingError(agentId, error) {
        logger.logError(`Routing error (${agentId})`, error);
        console.error(`  Routing error [${agentId}]: ${error}`);
      },
      countTokensFn: (text: string) => countTokens(text).count,
      buildPromptLayers(
        recentTurns: { role: string; content: string }[],
        currentMessage: string
      ) {
        const trimmed =
          tokenBudget && tokenBudget > 0
            ? trimToTokenBudget(recentTurns, tokenBudget, (text) => countTokens(text).count)
            : recentTurns;
        const latestSummary = summaryStore.getSummary(agentId);
        const workingSetContext = buildWorkingSetContext(agentId);
        const layers: Parameters<typeof buildContext>[0] = {
          systemPrompt,
          routingRules,
          recentTurns: trimmed,
          currentMessage,
        };
        if (latestSummary !== undefined) layers.latestSummary = latestSummary;
        if (workingSetContext !== "") layers.workingSetContext = workingSetContext;
        return buildContext(layers);
      },
    };
    // REQ-023: Rate limit only enforced when we have a token counter (heuristic used by default).
    if (maxTokensPerMinute > 0) {
      if (runtimeConfig.countTokensFn) {
        runtimeConfig.checkBudget = (t: number) => !budgetTracker.wouldExceedMinuteRate(t);
        runtimeConfig.recordTokens = (t: number) => budgetTracker.recordRequest(t);
      } else {
        console.warn(
          "session.maxTokensPerMinute is set but no token counter available; rate limit disabled for this agent."
        );
      }
    }
    const wrapped = wrapProvider(provider, effectiveModel);
    agents.push(
      new BaseAgent(agentConfig.id, bus, wrapped, runtimeConfig)
    );
  }

  let totalTurns = 0;
  const maxRounds = 500;
  let round = 0;

  console.log("Starting agent loop. Ctrl+C to stop.");
  while (round < maxRounds && totalTurns < sessionMaxTurns) {
    let anyRan = false;
    const ranThisRound = new Set<string>();
    for (const agent of agents) {
      const before = agent.getTurnCount();
      await agent.runOneTurn();
      const after = agent.getTurnCount();
      if (after > before) {
        anyRan = true;
        ranThisRound.add(agent.getStatus().agentId);
        totalTurns += after - before;
        const ctx = agent.getStatus();
        logger.logTurn(ctx.agentId, ctx.turnCount);
      }
    }

    const state: { agents: Record<string, AgentState>; sessionTurns?: number } = { agents: {} };
    state.sessionTurns = totalTurns;
    for (const agent of agents) {
      const ctx = agent.getStatus();
      const prev = priorState?.agents[ctx.agentId];
      const row: AgentState = {
        status: ctx.status,
        turnCount: ctx.turnCount,
        maxTurns: ctx.maxTurns,
        pinnedFactsCount: 0,
      };
      if (ctx.lastMessageAt !== undefined) row.lastMessageAt = ctx.lastMessageAt.toISOString();
      if (ctx.pendingToolRequest !== undefined) row.pendingToolRequest = ctx.pendingToolRequest;
      if (ctx.lastError !== undefined) row.lastError = ctx.lastError;
      const summary = summaryStore.getSummary(ctx.agentId);
      if (summary !== undefined) row.summary = summary;
      row.summaryValid = summaryStore.isValid(ctx.agentId);
      // REQ-019: Decrement escalation turns when agent ran this round; clear when 0
      if (prev?.escalationTurnsRemaining !== undefined) {
        const decrement = ranThisRound.has(ctx.agentId) ? 1 : 0;
        const remaining = prev.escalationTurnsRemaining - decrement;
        if (remaining > 0 && prev.escalatedProvider !== undefined && prev.escalatedModel !== undefined) {
          row.escalatedProvider = prev.escalatedProvider;
          row.escalatedModel = prev.escalatedModel;
          row.escalationTurnsRemaining = remaining;
        }
      } else if (prev?.escalatedProvider !== undefined && prev?.escalatedModel !== undefined) {
        row.escalatedProvider = prev.escalatedProvider;
        row.escalatedModel = prev.escalatedModel;
        if (prev.escalationTurnsRemaining !== undefined) row.escalationTurnsRemaining = prev.escalationTurnsRemaining;
      }
      state.agents[ctx.agentId] = row;
    }
    priorState = state;
    await writeFileAtomic(statePath, JSON.stringify(state, null, 2), "utf-8", { backup: true });

    const anyBlocked = agents.some(
      (a) => a.getStatus().status === "blocked_on_user"
    );
    if (anyBlocked) {
      console.log("Agent(s) blocked on tool approval. Run 'weave allow' to approve.");
      break;
    }
    // REQ-024: 80% session budget warning (broadcast once when crossing threshold)
    if (sessionMaxTurns > 0 && totalTurns >= Math.ceil(0.8 * sessionMaxTurns)) {
      const prevTotal = totalTurns - (anyRan ? 1 : 0);
      if (prevTotal < Math.ceil(0.8 * sessionMaxTurns) && agentIds.length > 0) {
        bus.post({
          fromAgentId: agentIds[0],
          to: { type: "broadcast" },
          body: "Session at 80% turn budget.",
        });
      }
    }
    // REQ-024: 100% graceful stop
    if (totalTurns >= sessionMaxTurns) {
      console.log("Session turn budget reached. Stopping.");
      break;
    }
    if (!anyRan) break;
    round++;
  }

  console.log("Stopped.");
}
