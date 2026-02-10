import { describe, it, expect } from "vitest";
import { parseToolRequest } from "../parser.js";

describe("parseToolRequest", () => {
  it("accepts only block with YAML-like body", () => {
    const msg = `
---TOOL_REQUEST---
tool: shell
action: run
target: npm test
reason: verify suite
---END_TOOL_REQUEST---
`;
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.tool).toBe("shell");
      expect(r.request.target).toBe("npm test");
    }
  });

  it("accepts only block with JSON body", () => {
    const msg = `---TOOL_REQUEST---
{"tool":"git","action":"status","target":".","reason":"check"}
---END_TOOL_REQUEST---`;
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.tool).toBe("git");
    }
  });

  it("rejects prose before block", () => {
    const msg = `Here is my request:\n---TOOL_REQUEST---\ntool: shell\ntarget: x\n---END_TOOL_REQUEST---`;
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("mixed_prose_and_tool_request");
  });

  it("rejects prose after block", () => {
    const msg = `---TOOL_REQUEST---\ntool: shell\ntarget: x\n---END_TOOL_REQUEST---\nThanks!`;
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("mixed_prose_and_tool_request");
  });

  it("rejects missing delimiters", () => {
    expect(parseToolRequest("tool: shell")).toMatchObject({ ok: false, reason: "missing_delimiters" });
  });

  it("rejects no block", () => {
    expect(parseToolRequest("hello world")).toMatchObject({ ok: false });
  });

  it("rejects unknown tool", () => {
    const msg = "---TOOL_REQUEST---\ntool: unknown\ntarget: x\n---END_TOOL_REQUEST---";
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("unknown_tool");
  });

  it("rejects when END before START", () => {
    const msg = "---END_TOOL_REQUEST---\ntool: shell\n---TOOL_REQUEST---";
    expect(parseToolRequest(msg)).toMatchObject({ ok: false, reason: "invalid_block_order" });
  });

  it("rejects multiple blocks (second START before END)", () => {
    const msg = "---TOOL_REQUEST---\ntool: shell\ntarget: a\n---TOOL_REQUEST---\ntool: git\n---END_TOOL_REQUEST---";
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe("multiple_blocks");
  });

  it("rejects invalid body (no tool key)", () => {
    const msg = "---TOOL_REQUEST---\naction: run\n---END_TOOL_REQUEST---";
    expect(parseToolRequest(msg)).toMatchObject({ ok: false, reason: "invalid_body" });
  });

  it("parses fs_write with action and target", () => {
    const msg = "---TOOL_REQUEST---\ntool: fs_write\naction: write\ntarget: path/to/file\n---END_TOOL_REQUEST---";
    const r = parseToolRequest(msg);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.tool).toBe("fs_write");
      expect(r.request.action).toBe("write");
      expect(r.request.target).toBe("path/to/file");
    }
  });
});
