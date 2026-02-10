import { describe, it, expect } from "vitest";
import { parseRoute } from "../messaging/routing.js";

describe("parseRoute", () => {
  describe("strict parse", () => {
    it("parses @to(agentId): message", () => {
      const r = parseRoute("@to(alice): hello");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "to", agentId: "alice" });
        expect(r.body).toBe("hello");
      }
    });

    it("parses @to(agentId): with space after colon", () => {
      const r = parseRoute("@to(bob):  hi there");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "to", agentId: "bob" });
        expect(r.body).toBe("hi there");
      }
    });

    it("parses @to(agent-id_1): body with agentId containing hyphen and underscore", () => {
      const r = parseRoute("@to(agent-id_1): task done");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "to", agentId: "agent-id_1" });
        expect(r.body).toBe("task done");
      }
    });

    it("parses @broadcast: message", () => {
      const r = parseRoute("@broadcast: everyone listen");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "broadcast" });
        expect(r.body).toBe("everyone listen");
      }
    });

    it("parses @reply-to:<msgId>: response", () => {
      const r = parseRoute("@reply-to:<msg_123>: here is the fix");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "reply-to", msgId: "msg_123" });
        expect(r.body).toBe("here is the fix");
      }
    });

    it("parses @reply-to:msgId: without angle brackets", () => {
      const r = parseRoute("@reply-to:msg_123: ok");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "reply-to", msgId: "msg_123" });
        expect(r.body).toBe("ok");
      }
    });
  });

  describe("fuzzy parse", () => {
    it("accepts @to(agentId) without colon (fuzzy)", () => {
      const r = parseRoute("@to(alice)  body text");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "to", agentId: "alice" });
        expect(r.body).toBe("body text");
      }
    });

    it("accepts @broadcast without colon (fuzzy)", () => {
      const r = parseRoute("@broadcast  hello all");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "broadcast" });
        expect(r.body).toBe("hello all");
      }
    });

    it("accepts @BROADCAST (case-insensitive fuzzy)", () => {
      const r = parseRoute("@BROADCAST: hi");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "broadcast" });
        expect(r.body).toBe("hi");
      }
    });
  });

  describe("invalid input", () => {
    it("returns structured error for empty input", () => {
      const r = parseRoute("");
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error).toContain("Empty");
        expect(r.code).toBe("empty");
      }
    });

    it("returns structured error for whitespace-only input", () => {
      const r = parseRoute("   ");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe("empty");
    });

    it("returns structured error for unknown directive", () => {
      const r = parseRoute("@unknown(thing): body");
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error).toContain("Invalid routing");
        expect(r.code).toBe("invalid_routing");
      }
    });

    it("returns structured error for @to with empty agentId", () => {
      const r = parseRoute("@to(): body");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe("invalid_routing");
    });

    it("returns structured error for plain text without @", () => {
      const r = parseRoute("just some text");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe("invalid_routing");
    });

    it("parses routing when a preamble line precedes the directive (first-line fallback)", () => {
      const r = parseRoute("Here is the design.\n\n@to(builder): Implement the following:\n- Express\n- TypeScript");
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.target).toEqual({ type: "to", agentId: "builder" });
        expect(r.body).toBe("Implement the following:\n- Express\n- TypeScript");
      }
    });
  });
});
