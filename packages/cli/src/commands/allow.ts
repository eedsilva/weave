import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { loadConfig } from "@weave/config";
import type { PermissionSet } from "@weave/permissions";
import { runToolWithApproval, type ToolRequest } from "@weave/core";
import { createAuditLogger, writeFileAtomic } from "@weave/storage";

const STATE_FILE = ".weave/state.json";
const AUDIT_FILE = ".weave/audit.ndjson";

interface AgentState {
  status?: string;
  lastMessageAt?: string;
  turnCount?: number;
  maxTurns?: number;
  pinnedFactsCount?: number;
  pendingToolRequest?: ToolRequest;
  lastToolResult?: string;
}

interface StateFile {
  agents: Record<string, AgentState>;
}

export async function runAllow(
  cwd: string,
  configPath: string,
  agentId?: string
): Promise<void> {
  const path = resolve(cwd, configPath);
  let result;
  try {
    result = await loadConfig(path);
  } catch (err) {
    console.error("Config error:", err);
    process.exit(1);
  }

  const statePath = resolve(cwd, STATE_FILE);
  let state: StateFile;
  try {
    const raw = await readFile(statePath, "utf-8");
    state = JSON.parse(raw) as StateFile;
  } catch {
    console.error("No state file or invalid state. Run 'weave start' first.");
    process.exit(1);
  }

  const entry = agentId
    ? [agentId, state.agents[agentId]] as const
    : Object.entries(state.agents).find(([, ag]) => ag.pendingToolRequest);
  if (!entry?.[1]?.pendingToolRequest) {
    const which = agentId ? `Agent '${agentId}'` : "No agent";
    console.error(`${which} has no pending tool request.`);
    process.exit(1);
  }

  const resolvedAgentId = entry[0];
  const request = entry[1].pendingToolRequest!;

  const agentConfig = result.config.team.agents.find((a) => a.id === resolvedAgentId);
  const permissions: PermissionSet = agentConfig?.permissions ?? {
    shell: false,
    fs_write: false,
    fs_delete: false,
    git: "read_only",
  };

  const auditPath = resolve(cwd, AUDIT_FILE);
  const auditLogger = createAuditLogger(auditPath);
  const runResult = await runToolWithApproval(request, permissions, {
    agentId: resolvedAgentId,
    cwd,
    auditLog: (entry) => auditLogger.logToolAttempt(entry),
  });

  const output =
    runResult.status === "denied"
      ? `Denied: ${runResult.error ?? "unknown"}`
      : runResult.error !== undefined
        ? runResult.error
        : runResult.output ?? "ok";

  const prev = state.agents[resolvedAgentId];
  const next: AgentState = {
    status: "waiting",
    lastToolResult: output,
  };
  if (prev?.lastMessageAt !== undefined) next.lastMessageAt = prev.lastMessageAt;
  if (prev?.turnCount !== undefined) next.turnCount = prev.turnCount;
  if (prev?.maxTurns !== undefined) next.maxTurns = prev.maxTurns;
  if (prev?.pinnedFactsCount !== undefined) next.pinnedFactsCount = prev.pinnedFactsCount;
  state.agents[resolvedAgentId] = next;

  await mkdir(dirname(statePath), { recursive: true });
  await writeFileAtomic(statePath, JSON.stringify(state, null, 2), "utf-8");
  console.log(`Approved and executed for ${resolvedAgentId}. Result: ${output.slice(0, 80)}${output.length > 80 ? "…" : ""}`);
}
