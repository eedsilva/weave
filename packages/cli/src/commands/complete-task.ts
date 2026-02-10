import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { loadConfig } from "@weave/config";
import type { PermissionSet } from "@weave/permissions";
import {
  TaskStore,
  runQualityGates,
  runToolWithApproval,
  type Task,
} from "@weave/core";
import { createAuditLogger, writeFileAtomic } from "@weave/storage";

const STATE_FILE = ".weave/state.json";
const TASKS_FILE = ".weave/tasks.json";
const AUDIT_FILE = ".weave/audit.ndjson";

export async function runCompleteTask(
  cwd: string,
  configPath: string,
  taskId: string
): Promise<void> {
  const path = resolve(cwd, configPath);
  const result = await loadConfig(path);
  const { config } = result;

  const definitions = config.tasks?.map((t) => ({
    id: t.id,
    title: t.title,
    deps: t.deps ?? [],
    outputs: t.outputs ?? [],
    gates: t.gates ?? [],
  }));
  const store = new TaskStore(definitions ?? []);

  const tasksPath = resolve(cwd, TASKS_FILE);
  try {
    const raw = await readFile(tasksPath, "utf-8");
    const serialized = JSON.parse(raw) as Task[];
    store.loadFrom(serialized);
  } catch {
    // no persisted state
  }

  const task = store.getById(taskId);
  if (!task) {
    console.error(`Task not found: ${taskId}`);
    process.exit(1);
  }
  if (task.status !== "in_progress" && task.status !== "blocked") {
    console.error(`Task ${taskId} is not in progress (status: ${task.status}).`);
    process.exit(1);
  }

  const auditLogger = createAuditLogger(resolve(cwd, AUDIT_FILE));
  const perms: PermissionSet = { shell: true, fs_write: false, fs_delete: false, git: "read_only" };
  const runShellCommand = async (command: string, workDir: string) => {
    const res = await runToolWithApproval(
      { tool: "shell", target: command },
      perms,
      { agentId: "complete-task", cwd: workDir, auditLog: (e) => auditLogger.logToolAttempt(e) }
    );
    const out = res.output ?? res.error ?? "";
    return { stdout: out, stderr: "", exitCode: res.status === "executed" && res.error === undefined ? 0 : 1 };
  };

  const statePath = resolve(cwd, STATE_FILE);
  let gateApprovals: Record<string, Record<string, boolean>> = {};
  try {
    const stateRaw = await readFile(statePath, "utf-8");
    const state = JSON.parse(stateRaw) as { gateApprovals?: Record<string, Record<string, boolean>> };
    gateApprovals = state.gateApprovals ?? {};
  } catch {
    // no state
  }
  const hasApprovalFor = (tId: string, approverAgentId: string) =>
    gateApprovals[tId]?.[approverAgentId] === true;

  const gateResult = await runQualityGates(task, {
    runShellCommand,
    hasApprovalFor,
    cwd,
  });

  if (!gateResult.passed) {
    if (gateResult.pendingApproval) {
      console.error(`Task ${taskId} requires approval from agent ${gateResult.pendingApproval.approverAgentId}. Run 'weave allow' or set gate approval.`);
    } else {
      console.error(`Gate failed: ${gateResult.feedback ?? "unknown"}`);
    }
    process.exit(1);
  }

  store.setStatus(taskId, "done");
  await mkdir(dirname(tasksPath), { recursive: true });
  await writeFileAtomic(tasksPath, JSON.stringify(store.serialize(), null, 2), "utf-8");
  console.log(`Task ${taskId} marked done.`);
}
