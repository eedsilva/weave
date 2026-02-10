/** Canonical tool request shape. REQ-016. */
export type ToolType = "shell" | "fs_write" | "fs_delete" | "git";

export interface ToolRequest {
  tool: ToolType;
  action?: string;
  target?: string;
  reason?: string;
  params?: Record<string, unknown>;
}

export type ParseToolResult =
  | { ok: true; request: ToolRequest }
  | { ok: false; reason: string };

export type ToolRunStatus = "executed" | "denied" | "pending_approval";

export interface ToolRunResult {
  status: ToolRunStatus;
  output?: string | undefined;
  error?: string | undefined;
  approvalSource?: "config" | "allowlist" | "user" | undefined;
}

export interface ToolRunOptions {
  agentId: string;
  cwd?: string;
  allowlist?: (req: ToolRequest) => boolean;
  auditLog?: (entry: ToolAuditEntry) => void;
}

export interface ToolAuditEntry {
  ts: string;
  agentId: string;
  tool: ToolType;
  action?: string | undefined;
  target?: string | undefined;
  status: "allowed" | "denied" | "approved" | "executed";
  approvalSource?: "config" | "allowlist" | "user" | undefined;
  outputSummary?: string | undefined;
  error?: string | undefined;
}
