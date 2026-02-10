import { describe, it, expect } from "vitest";
import { mergePermissions, DEFAULT_PERMISSIONS } from "../types.js";
import { allowedReadOnly } from "../GitFilter.js";
import { PermissionResolver } from "../resolver.js";

describe("mergePermissions", () => {
  it("returns base when no overrides", () => {
    const base = { ...DEFAULT_PERMISSIONS, shell: true };
    expect(mergePermissions(base, undefined)).toEqual(base);
  });

  it("overlays shell true", () => {
    const base = { ...DEFAULT_PERMISSIONS };
    expect(mergePermissions(base, { shell: true }).shell).toBe(true);
  });

  it("overlays git to none", () => {
    const base = { ...DEFAULT_PERMISSIONS, git: "read_only" as const };
    expect(mergePermissions(base, { git: "none" }).git).toBe("none");
  });
});

describe("PermissionResolver", () => {
  it("resolveForAgent applies config then CLI then REPL", () => {
    const resolver = new PermissionResolver({ shell: true });
    const config = { ...DEFAULT_PERMISSIONS };
    const resolved = resolver.resolveForAgent("a1", config);
    expect(resolved.shell).toBe(true);
  });

  it("setReplOverrides applies per agent", () => {
    const resolver = new PermissionResolver();
    resolver.setReplOverrides("a1", { fs_write: true });
    const config = { ...DEFAULT_PERMISSIONS };
    expect(resolver.resolveForAgent("a1", config).fs_write).toBe(true);
    expect(resolver.resolveForAgent("a2", config).fs_write).toBe(false);
  });
});

describe("allowedReadOnly", () => {
  it("allows status, diff, log, show, rev-parse, branch", () => {
    expect(allowedReadOnly("status", [])).toBe(true);
    expect(allowedReadOnly("diff", [])).toBe(true);
    expect(allowedReadOnly("log", [])).toBe(true);
    expect(allowedReadOnly("show", [])).toBe(true);
    expect(allowedReadOnly("rev-parse", [])).toBe(true);
    expect(allowedReadOnly("branch", [])).toBe(true);
  });

  it("rejects add, commit, push", () => {
    expect(allowedReadOnly("add", [])).toBe(false);
    expect(allowedReadOnly("commit", [])).toBe(false);
    expect(allowedReadOnly("push", [])).toBe(false);
  });

  it("rejects reset, checkout, merge, revert", () => {
    expect(allowedReadOnly("reset", [])).toBe(false);
    expect(allowedReadOnly("checkout", [])).toBe(false);
    expect(allowedReadOnly("merge", [])).toBe(false);
    expect(allowedReadOnly("revert", [])).toBe(false);
  });

  it("rejects branch -d", () => {
    expect(allowedReadOnly("branch", ["-d", "feature"])).toBe(false);
  });
});
