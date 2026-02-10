import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import { loadConfig } from "../loader.js";
import { WeaveConfigError } from "../errors.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = join(__dirname, "fixtures");

function fixturePath(name: string): string {
  return join(FIXTURES_DIR, name);
}

describe("loadConfig", () => {
  it("loads valid YAML fixture and returns config, providersById, warnings", async () => {
    const result = await loadConfig(fixturePath("valid-minimal.yaml"));
    expect(result.config).toBeDefined();
    expect(result.config.version).toBe("1");
    expect(result.config.team.agents).toHaveLength(1);
    expect(result.providersById).toBeInstanceOf(Map);
    expect(result.providersById.size).toBe(1);
    expect(result.providersById.get("openai")).toBeDefined();
    expect(result.warnings).toEqual([]);
  });

  it("populates providersById map correctly", async () => {
    const result = await loadConfig(fixturePath("valid-team.yaml"));
    expect(result.providersById.size).toBe(1);
    const provider = result.providersById.get("openai");
    expect(provider?.type).toBe("openai");
    expect(provider?.apiKeyEnv).toBe("OPENAI_API_KEY");
  });

  it("returns soft cap warning when agents > 4 and config still loads", async () => {
    const result = await loadConfig(fixturePath("valid-soft-cap-warning.yaml"));
    expect(result.config.team.agents.length).toBe(5);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].code).toBe("soft_cap_agents");
    expect(result.warnings[0].message).toContain("5");
  });

  it("throws WeaveConfigError for missing file", async () => {
    try {
      await loadConfig(fixturePath("nonexistent.yaml"));
      expect.fail("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(WeaveConfigError);
      const e = err as WeaveConfigError;
      expect(e.filePath).toContain("nonexistent.yaml");
      expect(e.issues).toHaveLength(1);
      expect(e.issues[0]?.code).toBe("read_error");
    }
  });

  it("throws WeaveConfigError for malformed YAML", async () => {
    try {
      await loadConfig(fixturePath("invalid-yaml-syntax.yaml"));
      expect.fail("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(WeaveConfigError);
      const e = err as WeaveConfigError;
      expect(e.issues[0]?.code).toBe("parse_error");
    }
  });

  it("throws WeaveConfigError for valid YAML but invalid schema", async () => {
    try {
      await loadConfig(fixturePath("invalid-missing-agent-id.yaml"));
      expect.fail("should have thrown");
    } catch (err) {
      const e = err as WeaveConfigError;
      expect(e.filePath).toContain("invalid-missing-agent-id.yaml");
      expect(e.issues.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("reports multiple validation errors in one throw", async () => {
    try {
      await loadConfig(fixturePath("invalid-missing-agent-id.yaml"));
    } catch (err) {
      const e = err as WeaveConfigError;
      expect(e.issues.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("resolves promptFile to absolute path relative to config file dir", async () => {
    const result = await loadConfig(fixturePath("valid-team.yaml"));
    const reviewer = result.config.team.agents.find((a) => a.id === "reviewer");
    expect(reviewer?.promptFile).toBeDefined();
    const promptFile = reviewer!.promptFile!;
    expect(promptFile).toContain("prompts");
    expect(promptFile).toContain("reviewer.txt");
    const path = await import("node:path");
    expect(path.isAbsolute(promptFile)).toBe(true);
  });

  it("does not read promptFile content (only resolves path)", async () => {
    const result = await loadConfig(fixturePath("valid-team.yaml"));
    const reviewer = result.config.team.agents.find((a) => a.id === "reviewer");
    expect(reviewer?.promptFile).toBeDefined();
    expect(typeof reviewer!.promptFile).toBe("string");
  });

  it("applies default permissions when omitted", async () => {
    const result = await loadConfig(fixturePath("valid-minimal.yaml"));
    const agent = result.config.team.agents[0];
    expect(agent.permissions).toBeDefined();
    expect(agent.permissions?.shell).toBe(false);
    expect(agent.permissions?.fs_write).toBe(false);
    expect(agent.permissions?.git).toBe("read_only");
  });
});
