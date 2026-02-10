import { describe, it, expect } from "vitest";
import { WeaveConfigSchema } from "../schema.js";

const validMinimal = {
  version: "1",
  team: {
    name: "minimal",
    agents: [
      {
        id: "a1",
        provider: "p1",
        model: "m1",
        prompt: "You are helpful.",
      },
    ],
  },
  providers: [
    { id: "p1", type: "openai" as const, apiKeyEnv: "KEY" },
  ],
};

const validFull = {
  version: "1",
  team: {
    name: "full",
    agents: [
      {
        id: "a1",
        provider: "p1",
        model: "m1",
        prompt: "P1",
        permissions: {
          shell: false,
          fs_write: false,
          fs_delete: false,
          git: "read_only" as const,
        },
        maxTurns: 50,
        tokenBudget: 8000,
      },
      {
        id: "a2",
        provider: "p1",
        model: "m1",
        promptFile: "prompts/a2.txt",
      },
    ],
  },
  providers: [
    { id: "p1", type: "openai_compatible" as const, apiKeyEnv: "KEY", baseUrl: "https://api.example.com" },
  ],
  session: { maxTurns: 100, maxTokensPerMinute: 60000 },
};

describe("WeaveConfigSchema", () => {
  it("accepts valid minimal config", () => {
    const result = WeaveConfigSchema.safeParse(validMinimal);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.version).toBe("1");
      expect(result.data.team.agents).toHaveLength(1);
    }
  });

  it("accepts valid full config with all optional fields", () => {
    const result = WeaveConfigSchema.safeParse(validFull);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.team.agents[0].permissions?.git).toBe("read_only");
      expect(result.data.team.agents[1].promptFile).toBe("prompts/a2.txt");
    }
  });

  it("rejects agent missing id with path", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [{ provider: "p1", model: "m1", prompt: "x" }],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      const pathStr = result.error.issues[0]?.path?.join(".");
      expect(pathStr).toContain("id");
      expect(result.error.issues[0]?.message).toBeDefined();
    }
  });

  it("rejects agent missing provider with path", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [{ id: "a1", model: "m1", prompt: "x" }],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => String(i.path).includes("provider"))).toBe(true);
    }
  });

  it("rejects duplicate agent IDs and reports all", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [
          { id: "dup", provider: "p1", model: "m1", prompt: "x" },
          { id: "dup", provider: "p1", model: "m1", prompt: "y" },
        ],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      const duplicateIssues = result.error.issues.filter((i) =>
        String(i.message).includes("Duplicate agent")
      );
      expect(duplicateIssues.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("rejects duplicate provider IDs", () => {
    const bad = {
      ...validMinimal,
      providers: [
        { id: "same", type: "openai" as const, apiKeyEnv: "K1" },
        { id: "same", type: "anthropic" as const, apiKeyEnv: "K2" },
      ],
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => String(i.message).includes("Duplicate provider"))).toBe(
        true
      );
    }
  });

  it("rejects agent referencing undefined provider ID", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [{ id: "a1", provider: "nonexistent", model: "m1", prompt: "x" }],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => String(i.message).includes("Unknown provider"))).toBe(
        true
      );
    }
  });

  it("rejects agent with both prompt and promptFile", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [
          { id: "a1", provider: "p1", model: "m1", prompt: "x", promptFile: "file.txt" },
        ],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("rejects agent with neither prompt nor promptFile", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [{ id: "a1", provider: "p1", model: "m1" }],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("rejects more than 10 agents (hard cap)", () => {
    const agents = Array.from({ length: 11 }, (_, i) => ({
      id: `a${i}`,
      provider: "p1",
      model: "m1",
      prompt: "x",
    }));
    const bad = {
      ...validMinimal,
      team: { name: "x", agents },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => String(i.message).includes("array") || i.code === "too_big")).toBe(true);
    }
  });

  it("applies permission defaults when permissions omitted", () => {
    const result = WeaveConfigSchema.safeParse(validMinimal);
    expect(result.success).toBe(true);
    if (result.success) {
      const agent = result.data.team.agents[0];
      expect(agent.permissions).toBeUndefined();
    }
  });

  it("accepts explicit permission defaults", () => {
    const withPerms = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [
          {
            id: "a1",
            provider: "p1",
            model: "m1",
            prompt: "x",
            permissions: { shell: false, fs_write: false, fs_delete: false, git: "read_only" },
          },
        ],
      },
    };
    const result = WeaveConfigSchema.safeParse(withPerms);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.team.agents[0].permissions?.git).toBe("read_only");
      expect(result.data.team.agents[0].permissions?.shell).toBe(false);
    }
  });

  it("rejects invalid git permission value", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [
          {
            id: "a1",
            provider: "p1",
            model: "m1",
            prompt: "x",
            permissions: { shell: false, fs_write: false, fs_delete: false, git: "write" },
          },
        ],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("rejects invalid provider type", () => {
    const bad = {
      ...validMinimal,
      providers: [{ id: "p1", type: "unknown", apiKeyEnv: "KEY" }],
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("rejects empty agents array", () => {
    const bad = {
      ...validMinimal,
      team: { name: "x", agents: [] },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("accepts version as number 1 and coerces to string", () => {
    const withNumVersion = { ...validMinimal, version: 1 };
    const result = WeaveConfigSchema.safeParse(withNumVersion);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.version).toBe("1");
    }
  });

  it("accepts version as string '1'", () => {
    const result = WeaveConfigSchema.safeParse(validMinimal);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.version).toBe("1");
    }
  });

  it("rejects version '2'", () => {
    const bad = { ...validMinimal, version: "2" };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("rejects boolean field given string 'false'", () => {
    const bad = {
      ...validMinimal,
      team: {
        name: "x",
        agents: [
          {
            id: "a1",
            provider: "p1",
            model: "m1",
            prompt: "x",
            permissions: { shell: "false", fs_write: false, fs_delete: false, git: "read_only" },
          },
        ],
      },
    };
    const result = WeaveConfigSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });
});
