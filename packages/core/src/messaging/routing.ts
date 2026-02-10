import type { RoutingTarget } from "./types.js";

/**
 * Parses routing syntax from agent output. REQ-003, REQ-004.
 * Attempts strict parse first, then fuzzy. If the whole response doesn't match,
 * looks for the first line that starts with @to(, @broadcast, or @reply-to and
 * parses from there (so a short preamble doesn't break routing).
 */
export function parseRoute(input: string): ParseRouteResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "Empty input", code: "empty" };
  }

  const strict = tryStrictParse(trimmed);
  if (strict) return strict;

  const fuzzy = tryFuzzyParse(trimmed);
  if (fuzzy) return fuzzy;

  const fallback = tryFirstRoutingLine(trimmed);
  if (fallback) return fallback;

  return {
    ok: false,
    error: "Invalid routing. Use @to(agentId): message, @broadcast: message, or @reply-to:<msgId>: response",
    code: "invalid_routing",
  };
}

/** Find first line that looks like a routing directive and parse from there. */
function tryFirstRoutingLine(trimmed: string): ParseRouteResult | null {
  const lines = trimmed.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (
      line.startsWith("@to(") ||
      line.startsWith("@broadcast") ||
      line.startsWith("@reply-to")
    ) {
      const fromHere = lines.slice(i).join("\n");
      const strict = tryStrictParse(fromHere);
      if (strict) return strict;
      const fuzzy = tryFuzzyParse(fromHere);
      if (fuzzy) return fuzzy;
    }
  }
  return null;
}

export type ParseRouteResult =
  | { ok: true; target: RoutingTarget; body: string }
  | { ok: false; error: string; code?: string };

// Strict: @to(agentId): body | @broadcast: body | @reply-to:<msgId>: body
// AgentId: one or more word chars (letters, digits, underscore, hyphen)
// MsgId: non-empty, allow alphanumeric, hyphen, underscore
const STRICT_TO = /^@to\s*\(\s*([a-zA-Z0-9_-]+)\s*\)\s*:\s*(.*)$/s;
const STRICT_BROADCAST = /^@broadcast\s*:\s*(.*)$/s;
const STRICT_REPLY_TO = /^@reply-to\s*:\s*<?([a-zA-Z0-9_-]+)>?\s*:\s*(.*)$/s;

function tryStrictParse(trimmed: string): ParseRouteResult | null {
  let m = STRICT_TO.exec(trimmed);
  if (m) {
    const agentId = m[1];
    if (agentId.length === 0) return null;
    return { ok: true, target: { type: "to", agentId }, body: m[2].trim() };
  }

  m = STRICT_BROADCAST.exec(trimmed);
  if (m) return { ok: true, target: { type: "broadcast" }, body: m[1].trim() };

  m = STRICT_REPLY_TO.exec(trimmed);
  if (m) {
    const msgId = m[1];
    if (msgId.length === 0) return null;
    return { ok: true, target: { type: "reply-to", msgId }, body: m[2].trim() };
  }

  return null;
}

// Fuzzy: optional space before colon, case-insensitive @broadcast, allow <msgId> or msgId
const FUZZY_TO = /^@to\s*\(\s*([a-zA-Z0-9_-]+)\s*\)\s*:?\s*(.*)$/s;
const FUZZY_BROADCAST = /^@broadcast\s*:?\s*(.*)$/si;
const FUZZY_REPLY_TO = /^@reply-to\s*:?\s*<?([a-zA-Z0-9_-]+)>?\s*:?\s*(.*)$/s;

function tryFuzzyParse(trimmed: string): ParseRouteResult | null {
  let m = FUZZY_TO.exec(trimmed);
  if (m && m[1].length > 0) {
    return { ok: true, target: { type: "to", agentId: m[1] }, body: m[2].trim() };
  }

  m = FUZZY_BROADCAST.exec(trimmed);
  if (m) return { ok: true, target: { type: "broadcast" }, body: m[1].trim() };

  m = FUZZY_REPLY_TO.exec(trimmed);
  if (m && m[1].length > 0) {
    return { ok: true, target: { type: "reply-to", msgId: m[1] }, body: m[2].trim() };
  }

  return null;
}
