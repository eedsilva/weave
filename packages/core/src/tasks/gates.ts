import type { Task } from "./types.js";

export interface GateRunOptions {
  /** Run a shell command; return stdout+stderr and exit code. */
  runShellCommand: (command: string, cwd: string) => Promise<{ stdout: string; stderr: string; exitCode: number }>;
  /** Check if gate approval has been granted (e.g. via weave allow). */
  hasApprovalFor: (taskId: string, approverAgentId: string) => boolean;
  cwd: string;
}

export interface GateRunResult {
  passed: boolean;
  feedback?: string;
  /** When agent_approval gate is not yet approved; caller should block and wait. */
  pendingApproval?: { taskId: string; approverAgentId: string };
}

/**
 * REQ-013: Run quality gates for a task. REQ-014: approver must not be task owner.
 */
export async function runQualityGates(
  task: Task,
  options: GateRunOptions
): Promise<GateRunResult> {
  const { runShellCommand, hasApprovalFor, cwd } = options;
  for (const gate of task.gates) {
    if (gate.type === "shell_command") {
      const result = await runShellCommand(gate.command, cwd);
      if (result.exitCode !== 0) {
        const out = [result.stdout, result.stderr].filter(Boolean).join("\n");
        return { passed: false, feedback: `Gate shell_command failed (exit ${result.exitCode}): ${out.slice(0, 200)}` };
      }
    } else if (gate.type === "agent_approval") {
      if (task.owner !== undefined && gate.approverAgentId === task.owner) {
        return { passed: false, feedback: "Approver cannot be task owner (REQ-014)." };
      }
      if (!hasApprovalFor(task.id, gate.approverAgentId)) {
        return { passed: false, pendingApproval: { taskId: task.id, approverAgentId: gate.approverAgentId } };
      }
    }
  }
  return { passed: true };
}

/**
 * REQ-014: Detect cycles in approval graph. Edges: owner -> approver for each task with agent_approval gate.
 * Returns true if valid (no cycle), false if cycle or self-approval.
 */
export function validateApprovalGraph(tasks: Task[]): { valid: boolean; error?: string } {
  const edges: Map<string, string> = new Map(); // owner -> approver
  for (const t of tasks) {
    for (const gate of t.gates) {
      if (gate.type === "agent_approval") {
        if (t.owner !== undefined && t.owner === gate.approverAgentId) {
          return { valid: false, error: `Task ${t.id}: approver cannot be task owner.` };
        }
        if (t.owner !== undefined) {
          edges.set(t.owner, gate.approverAgentId);
        }
      }
    }
  }
  // Cycle detection: follow edges from each node
  const nodes = new Set<string>([...edges.keys(), ...edges.values()]);
  for (const start of nodes) {
    const visited = new Set<string>();
    let cur: string | undefined = start;
    while (cur) {
      if (visited.has(cur)) {
        if (cur === start) return { valid: false, error: "Cyclic approval dependency detected." };
        break;
      }
      visited.add(cur);
      cur = edges.get(cur);
    }
  }
  return { valid: true };
}
