import type { ToolRequest, ToolType, ParseToolResult } from "./types.js";

const START = "---TOOL_REQUEST---";
const END = "---END_TOOL_REQUEST---";

const VALID_TOOLS: ToolType[] = ["shell", "fs_write", "fs_delete", "git"];

/**
 * Strict parser per REQ-016. Message must be ONLY one block; no prose before/after.
 * Body between delimiters parsed as YAML-like (key: value) or JSON.
 */
export function parseToolRequest(message: string): ParseToolResult {
  const trimmed = message.trim();
  const startIdx = trimmed.indexOf(START);
  const endIdx = trimmed.indexOf(END);

  if (startIdx === -1 || endIdx === -1) {
    return { ok: false, reason: "missing_delimiters" };
  }
  if (startIdx >= endIdx) {
    return { ok: false, reason: "invalid_block_order" };
  }

  const before = trimmed.slice(0, startIdx).trim();
  const after = trimmed.slice(endIdx + END.length).trim();
  if (before.length > 0 || after.length > 0) {
    return { ok: false, reason: "mixed_prose_and_tool_request" };
  }

  const secondStart = trimmed.indexOf(START, startIdx + 1);
  if (secondStart !== -1 && secondStart < endIdx) {
    return { ok: false, reason: "multiple_blocks" };
  }

  const body = trimmed.slice(startIdx + START.length, endIdx).trim();
  const parsed = parseBody(body);
  if (!parsed || !parsed.tool) {
    return { ok: false, reason: "invalid_body" };
  }

  if (!VALID_TOOLS.includes(parsed.tool as ToolType)) {
    return { ok: false, reason: "unknown_tool" };
  }

  const request: ToolRequest = {
    tool: parsed.tool as ToolType,
  };
  if (parsed.action !== undefined) request.action = parsed.action;
  if (parsed.target !== undefined) request.target = parsed.target;
  if (parsed.reason !== undefined) request.reason = parsed.reason;
  if (parsed.params !== undefined) request.params = parsed.params;
  return { ok: true, request };
}

function parseBody(body: string): Partial<ToolRequest> | null {
  const trimmed = body.trim();
  if (trimmed.startsWith("{")) {
    try {
      const o = JSON.parse(trimmed) as Record<string, unknown>;
      const result: Partial<ToolRequest> = { tool: o.tool as ToolType };
      if (o.action !== undefined) result.action = o.action as string;
      if (o.target !== undefined) result.target = o.target as string;
      if (o.reason !== undefined) result.reason = o.reason as string;
      if (o.params !== undefined) result.params = o.params as Record<string, unknown>;
      return result;
    } catch {
      return null;
    }
  }
  const keyValue: Record<string, string> = {};
  for (const line of trimmed.split("\n")) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    keyValue[key] = value;
  }
  if (!keyValue.tool) return null;
  const result: Partial<ToolRequest> = { tool: keyValue.tool as ToolType };
  if (keyValue.action !== undefined) result.action = keyValue.action;
  if (keyValue.target !== undefined) result.target = keyValue.target;
  if (keyValue.reason !== undefined) result.reason = keyValue.reason;
  return result;
}
