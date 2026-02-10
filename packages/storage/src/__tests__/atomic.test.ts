import { describe, it, expect, afterEach } from "vitest";
import { mkdtempSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { writeFileAtomic } from "../atomic.js";

describe("writeFileAtomic", () => {
  let dir: string;

  afterEach(() => {
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("writes content to path; .tmp is removed", async () => {
    dir = mkdtempSync(join(tmpdir(), "weave-atomic-"));
    const path = join(dir, "file.txt");
    await writeFileAtomic(path, "hello");
    expect(existsSync(path)).toBe(true);
    expect(existsSync(path + ".tmp")).toBe(false);
    expect(readFileSync(path, "utf-8")).toBe("hello");
  });

  it("creates parent directory", async () => {
    dir = mkdtempSync(join(tmpdir(), "weave-atomic-"));
    const path = join(dir, "sub", "nested", "file.txt");
    await writeFileAtomic(path, "nested");
    expect(readFileSync(path, "utf-8")).toBe("nested");
  });

  it("with backup: copies existing file to .bak then overwrites", async () => {
    dir = mkdtempSync(join(tmpdir(), "weave-atomic-"));
    const path = join(dir, "state.json");
    await writeFileAtomic(path, "first", "utf-8");
    await writeFileAtomic(path, "second", "utf-8", { backup: true });
    expect(readFileSync(path, "utf-8")).toBe("second");
    expect(readFileSync(path + ".bak", "utf-8")).toBe("first");
  });

  it("with backup and no existing file: writes without error", async () => {
    dir = mkdtempSync(join(tmpdir(), "weave-atomic-"));
    const path = join(dir, "new.json");
    await writeFileAtomic(path, "only", "utf-8", { backup: true });
    expect(readFileSync(path, "utf-8")).toBe("only");
    expect(existsSync(path + ".bak")).toBe(false);
  });
});
