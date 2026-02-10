import { appendFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

/** REQ-021: One entry per tool attempt (allowed, denied, approved, executed). */
export interface AuditEntry {
  ts: string;
  agentId: string;
  tool: string;
  action?: string | undefined;
  target?: string | undefined;
  status: "allowed" | "denied" | "approved" | "executed";
  approvalSource?: "config" | "allowlist" | "user" | undefined;
  outputSummary?: string | undefined;
  error?: string | undefined;
}

export interface AuditLogger {
  logToolAttempt(entry: AuditEntry): void;
}

/**
 * Creates an audit logger that appends one NDJSON line per tool attempt.
 * REQ-021: All tool usage SHALL be logged.
 */
export function createAuditLogger(auditFilePath: string): AuditLogger {
  return {
    logToolAttempt(entry: AuditEntry): void {
      const dir = dirname(auditFilePath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      const line = JSON.stringify(entry) + "\n";
      appendFileSync(auditFilePath, line, "utf8");
    },
  };
}

/**
 * Reads audit log file and returns parsed entries (newest last).
 * Returns [] if file does not exist or is empty.
 */
export function readAuditLog(auditFilePath: string): AuditEntry[] {
  if (!existsSync(auditFilePath)) return [];
  const content = readFileSync(auditFilePath, "utf8");
  const lines = content.trim().split("\n").filter(Boolean);
  const entries: AuditEntry[] = [];
  for (const line of lines) {
    try {
      entries.push(JSON.parse(line) as AuditEntry);
    } catch {
      // skip malformed lines
    }
  }
  return entries;
}
