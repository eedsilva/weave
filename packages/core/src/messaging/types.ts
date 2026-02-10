/**
 * Routing targets per REQ-003: @to(agentId), @broadcast, @reply-to:<msgId>
 */
export type RoutingTarget =
  | { type: "to"; agentId: string }
  | { type: "broadcast" }
  | { type: "reply-to"; msgId: string };

/**
 * Plain-text message with routing. REQ-003: explicit message passing only.
 */
export interface Message {
  id: string;
  fromAgentId: string;
  to: RoutingTarget;
  body: string;
  replyToMsgId?: string;
  createdAt: Date;
}

/**
 * Result of parsing a routing line. REQ-004: structured error when invalid.
 */
export type ParseResult =
  | { ok: true; target: RoutingTarget; body: string }
  | { ok: false; error: string; code?: string };
