import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { writeFileAtomic } from "@weave/storage";

const STATE_FILE = ".weave/state.json";

interface AgentState {
  status?: string;
  lastMessageAt?: string;
  turnCount?: number;
  maxTurns?: number;
  pinnedFactsCount?: number;
  summary?: string;
  summaryValid?: boolean;
  [key: string]: unknown;
}

interface StateFile {
  agents: Record<string, AgentState>;
}

export async function runInvalidateSummary(
  cwd: string,
  _configPath: string,
  agentId?: string
): Promise<void> {
  const statePath = resolve(cwd, STATE_FILE);
  let state: StateFile;
  try {
    const raw = await readFile(statePath, "utf-8");
    state = JSON.parse(raw) as StateFile;
  } catch {
    console.error("No state file. Run 'weave start' first.");
    process.exit(1);
  }

  const ids = agentId ? [agentId] : Object.keys(state.agents);
  for (const id of ids) {
    if (state.agents[id]) {
      state.agents[id].summaryValid = false;
    }
  }
  await mkdir(dirname(statePath), { recursive: true });
  await writeFileAtomic(statePath, JSON.stringify(state, null, 2), "utf-8");
  console.log(`Summary invalidated for: ${ids.join(", ") || "all agents"}`);
}

export async function runResummarize(
  cwd: string,
  configPath: string,
  agentId?: string
): Promise<void> {
  await runInvalidateSummary(cwd, configPath, agentId);
  console.log("Run 'weave start' to continue; summary will be regenerated when implemented.");
}
