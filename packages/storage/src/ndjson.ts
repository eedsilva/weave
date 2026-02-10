import pino from "pino";

/** REQ-020: NDJSON log events for agent turns, messages, errors */
export interface SessionLogger {
  logTurn(agentId: string, turn: number, extra?: Record<string, unknown>): void;
  logMessage(from: string, to: string, body: string, msgId: string): void;
  logError(message: string, error?: unknown): void;
  /** Log routing after a turn (who the agent addressed, body preview). */
  logRouting(
    fromAgentId: string,
    targetType: string,
    targetId: string | undefined,
    bodyPreview: string
  ): void;
}

/**
 * Creates a logger that writes one JSON object per line to the given file path.
 */
export function createLogger(logFilePath: string): SessionLogger {
  const dest = pino.destination({ dest: logFilePath, append: true, mkdir: true });
  const log = pino({}, dest);

  return {
    logTurn(agentId: string, turn: number, extra?: Record<string, unknown>) {
      log.info({ event: "turn", agentId, turn, ts: new Date().toISOString(), ...extra });
    },
    logMessage(from: string, to: string, body: string, msgId: string) {
      log.info({
        event: "message",
        from,
        to,
        body,
        msgId,
        ts: new Date().toISOString(),
      });
    },
    logError(message: string, error?: unknown) {
      log.error({
        event: "error",
        message,
        error: error instanceof Error ? error.message : String(error),
        ts: new Date().toISOString(),
      });
    },
    logRouting(
      fromAgentId: string,
      targetType: string,
      targetId: string | undefined,
      bodyPreview: string
    ) {
      log.info({
        event: "routing",
        fromAgentId,
        targetType,
        targetId: targetId ?? null,
        bodyPreview,
        ts: new Date().toISOString(),
      });
    },
  };
}
