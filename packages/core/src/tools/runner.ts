import type { PermissionSet } from "@weave/permissions";
import type { ToolRequest, ToolRunResult, ToolRunOptions, ToolAuditEntry } from "./types.js";
import { runShellCommand } from "./shell.js";
import { runFsWrite, runFsDelete } from "./fs.js";
import { runGitCommand } from "./git.js";

function audit(options: ToolRunOptions, entry: Partial<Omit<ToolAuditEntry, "ts" | "agentId">> & Pick<ToolAuditEntry, "tool" | "status">): void {
  const out: ToolAuditEntry = {
    ts: new Date().toISOString(),
    agentId: options.agentId,
    tool: entry.tool,
    status: entry.status,
  };
  if (entry.action !== undefined) out.action = entry.action;
  if (entry.target !== undefined) out.target = entry.target;
  if (entry.approvalSource !== undefined) out.approvalSource = entry.approvalSource;
  if (entry.outputSummary !== undefined) out.outputSummary = entry.outputSummary;
  if (entry.error !== undefined) out.error = entry.error;
  options.auditLog?.(out);
}

/**
 * REQ-017: Permission check -> Allowlist or user approval -> Execute -> Audit.
 */
export async function runTool(
  request: ToolRequest,
  permissions: PermissionSet,
  options: ToolRunOptions
): Promise<ToolRunResult> {
  const { cwd = process.cwd(), allowlist } = options;

  if (request.tool === "shell" && !permissions.shell) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "shell not permitted" });
    return { status: "denied", error: "shell not permitted" };
  }
  if (request.tool === "fs_write" && !permissions.fs_write) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "fs_write not permitted" });
    return { status: "denied", error: "fs_write not permitted" };
  }
  if (request.tool === "fs_delete" && !permissions.fs_delete) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "fs_delete not permitted" });
    return { status: "denied", error: "fs_delete not permitted" };
  }
  if (request.tool === "git" && permissions.git === "none") {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "git not permitted" });
    return { status: "denied", error: "git not permitted" };
  }

  const isAllowlisted = allowlist?.(request) ?? false;
  if (!isAllowlisted) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "approved", approvalSource: "user" });
    return { status: "pending_approval", approvalSource: "user" };
  }

  const approvalSource: "config" | "allowlist" | "user" = "allowlist";
  let output = "";
  let error: string | undefined;

  switch (request.tool) {
    case "shell": {
      const target = request.target ?? "";
      const result = await runShellCommand(target, cwd);
      output = result.stdout + (result.stderr ? "\n" + result.stderr : "");
      if (result.exitCode !== 0) error = `exit ${result.exitCode}`;
      break;
    }
    case "fs_write": {
      const path = request.target ?? "";
      const content = (request.params?.content as string) ?? "";
      const result = await runFsWrite(path, content);
      if (!result.success) {
        error = result.error;
        output = "";
      } else {
        output = "ok";
      }
      break;
    }
    case "fs_delete": {
      const path = request.target ?? "";
      const result = await runFsDelete(path);
      if (!result.success) {
        error = result.error;
        output = "";
      } else {
        output = "ok";
      }
      break;
    }
    case "git": {
      const argStr = request.target ?? request.action ?? "status";
      const args = argStr.trim().split(/\s+/);
      const cmd = args[0];
      const rest = args.slice(1);
      const result = await runGitCommand([cmd, ...rest], cwd);
      output = result.stdout + (result.stderr ? "\n" + result.stderr : "");
      if (result.exitCode !== 0) error = output || `exit ${result.exitCode}`;
      break;
    }
    default:
      return { status: "denied", error: "unknown tool" };
  }

  audit(options, {
    tool: request.tool,
    action: request.action,
    target: request.target,
    status: "executed",
    approvalSource,
    outputSummary: output.slice(0, 200),
    error,
  });

  const result: ToolRunResult = { status: "executed", output, approvalSource };
  if (error !== undefined) result.error = error;
  return result;
}

/**
 * Execute a request that was previously approved (e.g. user said Y).
 * Skips allowlist check and runs immediately; still audits.
 */
export async function runToolWithApproval(
  request: ToolRequest,
  permissions: PermissionSet,
  options: ToolRunOptions
): Promise<ToolRunResult> {
  const { cwd = process.cwd() } = options;

  if (request.tool === "shell" && !permissions.shell) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "shell not permitted" });
    return { status: "denied", error: "shell not permitted" };
  }
  if (request.tool === "fs_write" && !permissions.fs_write) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "fs_write not permitted" });
    return { status: "denied", error: "fs_write not permitted" };
  }
  if (request.tool === "fs_delete" && !permissions.fs_delete) {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "fs_delete not permitted" });
    return { status: "denied", error: "fs_delete not permitted" };
  }
  if (request.tool === "git" && permissions.git === "none") {
    audit(options, { tool: request.tool, action: request.action, target: request.target, status: "denied", error: "git not permitted" });
    return { status: "denied", error: "git not permitted" };
  }

  const approvalSource = "user" as const;
  let output = "";
  let error: string | undefined;

  switch (request.tool) {
    case "shell": {
      const target = request.target ?? "";
      const result = await runShellCommand(target, cwd);
      output = result.stdout + (result.stderr ? "\n" + result.stderr : "");
      if (result.exitCode !== 0) error = `exit ${result.exitCode}`;
      break;
    }
    case "fs_write": {
      const path = request.target ?? "";
      const content = (request.params?.content as string) ?? "";
      const result = await runFsWrite(path, content);
      if (!result.success) {
        error = result.error;
        output = "";
      } else {
        output = "ok";
      }
      break;
    }
    case "fs_delete": {
      const path = request.target ?? "";
      const result = await runFsDelete(path);
      if (!result.success) {
        error = result.error;
        output = "";
      } else {
        output = "ok";
      }
      break;
    }
    case "git": {
      const argStr = request.target ?? request.action ?? "status";
      const args = argStr.trim().split(/\s+/);
      const cmd = args[0];
      const rest = args.slice(1);
      const result = await runGitCommand([cmd, ...rest], cwd);
      output = result.stdout + (result.stderr ? "\n" + result.stderr : "");
      if (result.exitCode !== 0) error = output || `exit ${result.exitCode}`;
      break;
    }
    default:
      return { status: "denied", error: "unknown tool" };
  }

  audit(options, {
    tool: request.tool,
    action: request.action,
    target: request.target,
    status: "executed",
    approvalSource,
    outputSummary: output.slice(0, 200),
    error,
  });

  const result: ToolRunResult = { status: "executed", output, approvalSource };
  if (error !== undefined) result.error = error;
  return result;
}
