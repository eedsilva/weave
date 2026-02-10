import { resolve } from "node:path";
import { readAuditLog, type AuditEntry } from "@weave/storage";

const DEFAULT_AUDIT_FILE = ".weave/audit.ndjson";

function formatEntry(entry: AuditEntry): string {
  const parts = [
    entry.ts,
    entry.agentId,
    entry.tool,
    entry.action ?? "-",
    entry.target ?? "-",
    entry.status,
  ];
  if (entry.approvalSource) parts.push(entry.approvalSource);
  if (entry.error) parts.push(`error=${entry.error.slice(0, 40)}`);
  return parts.join(" | ");
}

export async function runAudit(
  cwd: string,
  auditPath: string,
  json: boolean
): Promise<void> {
  const path = resolve(cwd, auditPath || DEFAULT_AUDIT_FILE);
  const entries = readAuditLog(path);
  if (json) {
    for (const e of entries) {
      console.log(JSON.stringify(e));
    }
    return;
  }
  if (entries.length === 0) {
    console.log("No audit entries.");
    return;
  }
  console.log("ts                      | agent     | tool      | action | target | status   | ...");
  console.log("-".repeat(90));
  for (const e of entries) {
    console.log(formatEntry(e));
  }
}
