import type { TaskStatus } from "../types.js";

/** Runtime task: definition + owner and status (REQ-012). */
export interface Task {
  id: string;
  title: string;
  owner?: string;
  status: TaskStatus;
  deps: string[];
  outputs: string[];
  /** Gate definitions for REQ-013 (shell_command, agent_approval). */
  gates: ({ type: "shell_command"; command: string } | { type: "agent_approval"; approverAgentId: string })[];
}

export interface TaskStoreOptions {
  /** Initial task definitions (from config). */
  definitions?: { id: string; title: string; deps: string[]; outputs: string[]; gates: Task["gates"] }[];
}
