import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { writeFileAtomic } from "@weave/storage";
import { loadConfig } from "@weave/config";

const STATE_FILE = ".weave/state.json";
const DEFAULT_ESCALATION_TURNS = 10;

interface AgentState {
  status?: string;
  lastMessageAt?: string;
  turnCount?: number;
  maxTurns?: number;
  escalatedProvider?: string;
  escalatedModel?: string;
  escalationTurnsRemaining?: number;
  [key: string]: unknown;
}

interface StateFile {
  agents: Record<string, AgentState>;
}

/**
 * REQ-019: Escalate an agent to another provider/model. Takes effect on next weave start.
 * Permissions do not change; prompt is rebuilt each turn.
 */
export async function runEscalate(
  cwd: string,
  configPath: string,
  agentId: string,
  providerId: string,
  model: string,
  turns?: number
): Promise<void> {
  const path = resolve(cwd, configPath);
  let result;
  try {
    result = await loadConfig(path);
  } catch (err) {
    console.error("Config error:", err);
    process.exit(1);
  }

  const { config } = result;
  const providerIds = new Set(config.providers.map((p) => p.id));
  if (!providerIds.has(providerId)) {
    console.error(`Unknown provider: ${providerId}`);
    process.exit(1);
  }

  const agentIds = config.team.agents.map((a) => a.id);
  if (!agentIds.includes(agentId)) {
    console.error(`Unknown agent: ${agentId}`);
    process.exit(1);
  }

  const statePath = resolve(cwd, STATE_FILE);
  let state: StateFile;
  try {
    const raw = await readFile(statePath, "utf-8");
    state = JSON.parse(raw) as StateFile;
  } catch {
    state = { agents: {} };
  }

  if (!state.agents[agentId]) {
    state.agents[agentId] = {};
  }
  state.agents[agentId].escalatedProvider = providerId;
  state.agents[agentId].escalatedModel = model;
  state.agents[agentId].escalationTurnsRemaining = turns ?? DEFAULT_ESCALATION_TURNS;

  await mkdir(dirname(statePath), { recursive: true });
  await writeFileAtomic(statePath, JSON.stringify(state, null, 2), "utf-8");
  console.log(`Escalated ${agentId} to provider=${providerId} model=${model} (${state.agents[agentId].escalationTurnsRemaining} turns). Run 'weave start' to apply.`);
}
