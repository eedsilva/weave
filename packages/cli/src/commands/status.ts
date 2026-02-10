import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadConfig } from "@weave/config";

const STATE_FILE = ".weave/state.json";
const TASKS_FILE = ".weave/tasks.json";
const LOCKS_FILE = ".weave/locks.json";

const MAX_STATUS_LEN = 14;
const MAX_PENDING_LEN = 16;

interface AgentState {
  status: string;
  lastMessageAt?: string;
  turnCount: number;
  maxTurns: number;
  pinnedFactsCount?: number;
  pendingToolRequest?: { tool: string; action?: string; target?: string };
  lastError?: string;
}

interface StateFile {
  agents: Record<string, AgentState>;
  sessionTurns?: number;
}

function formatAge(isoDate: string | undefined): string {
  if (!isoDate) return "N/A";
  const d = new Date(isoDate);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h`;
}

function truncate(s: string, maxLen: number): string {
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(0, maxLen - 3)) + "...";
}

export async function runStatus(cwd: string, configPath: string): Promise<void> {
  const path = resolve(cwd, configPath);
  let config;
  try {
    const result = await loadConfig(path);
    config = result.config;
  } catch (err) {
    console.error("Failed to load config:", err);
    process.exit(1);
  }

  const statePath = resolve(cwd, STATE_FILE);
  let state: StateFile | null = null;
  try {
    const raw = await readFile(statePath, "utf-8");
    state = JSON.parse(raw) as StateFile;
  } catch {
    // not running or no state yet
  }

  const sessionMaxTurns = config.session?.maxTurns;
  if (state?.sessionTurns !== undefined && sessionMaxTurns !== undefined) {
    console.log(`Session turns: ${state.sessionTurns} / ${sessionMaxTurns}`);
  }

  let tasksSummary: string | null = null;
  try {
    const tasksRaw = await readFile(resolve(cwd, TASKS_FILE), "utf-8");
    const tasks = JSON.parse(tasksRaw) as { status: string }[];
    const total = tasks.length;
    const inProgress = tasks.filter((t) => t.status === "in_progress" || t.status === "blocked").length;
    tasksSummary = `Tasks: ${total} total, ${inProgress} in progress/blocked`;
  } catch {
    // no tasks file
  }
  if (tasksSummary) console.log(tasksSummary);

  let locksCount: number | null = null;
  try {
    const locksRaw = await readFile(resolve(cwd, LOCKS_FILE), "utf-8");
    const locks = JSON.parse(locksRaw) as unknown[];
    if (Array.isArray(locks) && locks.length > 0) locksCount = locks.length;
  } catch {
    // no locks file
  }
  if (locksCount !== null) console.log(`Locks: ${locksCount} file(s)`);

  const agentIds = config.team.agents.map((a) => a.id);
  const maxTurns = config.team.agents.map((a) => a.maxTurns ?? 50);
  console.log(`Agent      | ${"Status".padEnd(MAX_STATUS_LEN)} | Last message | Turns  | Pinned | ${"Pending tool".padEnd(MAX_PENDING_LEN)}`);
  console.log(
    "-----------|" + "-".repeat(MAX_STATUS_LEN + 2) + "|--------------|--------|--------|" + "-".repeat(MAX_PENDING_LEN + 2)
  );
  for (let i = 0; i < agentIds.length; i++) {
    const id = agentIds[i];
    const ag = state?.agents[id];
    const status = truncate(ag?.status ?? "not running", MAX_STATUS_LEN);
    const age = formatAge(ag?.lastMessageAt);
    const turnCount = ag?.turnCount ?? 0;
    const max = ag?.maxTurns ?? maxTurns[i] ?? 50;
    const pinned = ag?.pinnedFactsCount ?? 0;
    const pendingRaw = ag?.pendingToolRequest
      ? `${ag.pendingToolRequest.tool}${ag.pendingToolRequest.target ? `: ${ag.pendingToolRequest.target}` : ""}`
      : "-";
    const pending = truncate(pendingRaw, MAX_PENDING_LEN);
    console.log(
      `${id.padEnd(10)} | ${status.padEnd(MAX_STATUS_LEN)} | ${age.padEnd(12)} | ${turnCount}/${max} | ${pinned}      | ${pending}`
    );
    if (ag?.lastError) {
      console.log(`  ^ lastError: ${ag.lastError}`);
    }
  }
}
