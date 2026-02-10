import type { TaskStatus } from "../types.js";
import type { Task } from "./types.js";

/** REQ-012: Task graph and claim state. Only one agent may claim a task; deps must be satisfied before claim. */
export class TaskStore {
  private tasks: Map<string, Task> = new Map();

  constructor(definitions?: { id: string; title: string; deps: string[]; outputs: string[]; gates: Task["gates"] }[]) {
    if (definitions) {
      for (const d of definitions) {
        this.tasks.set(d.id, {
          id: d.id,
          title: d.title,
          status: "pending",
          deps: d.deps,
          outputs: d.outputs,
          gates: d.gates,
        });
      }
    }
  }

  getById(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  getAll(): Task[] {
    return Array.from(this.tasks.values());
  }

  /** Tasks that have all deps done and status pending (claimable by any agent). */
  getClaimable(_agentId: string): Task[] {
    return this.getAll().filter((t) => {
      if (t.status !== "pending" || t.owner !== undefined) return false;
      for (const depId of t.deps) {
        const dep = this.tasks.get(depId);
        if (!dep || dep.status !== "done") return false;
      }
      return true;
    });
  }

  /** REQ-012: Claim task only if no owner and deps satisfied. */
  claim(taskId: string, agentId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task || task.status !== "pending" || task.owner !== undefined) return false;
    for (const depId of task.deps) {
      const dep = this.tasks.get(depId);
      if (!dep || dep.status !== "done") return false;
    }
    task.owner = agentId;
    task.status = "in_progress";
    return true;
  }

  setStatus(taskId: string, status: TaskStatus): void {
    const task = this.tasks.get(taskId);
    if (task) task.status = status;
  }

  getDependents(taskId: string): Task[] {
    return this.getAll().filter((t) => t.deps.includes(taskId));
  }

  /** Get current task for an agent (one they own and is in_progress or blocked). */
  getCurrentTaskForAgent(agentId: string): Task | undefined {
    return this.getAll().find(
      (t) => t.owner === agentId && (t.status === "in_progress" || t.status === "blocked" || t.status === "claimed")
    );
  }

  /** Load state from serialized tasks (e.g. from .weave/tasks.json). */
  loadFrom(serialized: Task[]): void {
    this.tasks.clear();
    for (const t of serialized) {
      this.tasks.set(t.id, { ...t });
    }
  }

  /** Serialize for persistence. */
  serialize(): Task[] {
    return this.getAll().map((t) => ({ ...t }));
  }
}
