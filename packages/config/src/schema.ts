import { z } from "zod";

// Permission config -- REQ-015
export const PermissionSchema = z.object({
  shell: z.boolean().default(false),
  fs_write: z.boolean().default(false),
  fs_delete: z.boolean().default(false),
  git: z.enum(["none", "read_only", "full"]).default("read_only"),
});

export type PermissionConfig = z.infer<typeof PermissionSchema>;

// Agent prompt: discriminated union -- exactly one of prompt or promptFile
const AgentPromptSchema = z.union([
  z.object({ prompt: z.string().min(1), promptFile: z.undefined().optional() }),
  z.object({ promptFile: z.string().min(1), prompt: z.undefined().optional() }),
]);

// Agent definition -- REQ-001. REQ-009: optional working set of file paths.
const AgentBaseSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  model: z.string().min(1),
  permissions: PermissionSchema.optional(),
  maxTurns: z.number().int().positive().optional(),
  tokenBudget: z.number().int().positive().optional(),
  workingSet: z.array(z.string()).max(20).optional(),
});

export const AgentSchema = AgentBaseSchema.and(AgentPromptSchema);
export type AgentConfig = z.infer<typeof AgentSchema>;

// Provider -- REQ-002
export const ProviderSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["openai_compatible", "openai", "anthropic"]),
  baseUrl: z.string().url().optional(),
  apiKeyEnv: z.string().min(1),
});

export type ProviderConfig = z.infer<typeof ProviderSchema>;

// Session budgets -- REQ-023
export const SessionSchema = z.object({
  maxTurns: z.number().int().positive().optional(),
  maxTokensPerMinute: z.number().int().positive().optional(),
});

export type SessionConfig = z.infer<typeof SessionSchema>;

// Quality gate -- REQ-013 (used by tasks)
export const QualityGateSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("shell_command"), command: z.string().min(1) }),
  z.object({ type: z.literal("agent_approval"), approverAgentId: z.string().min(1) }),
]);
export type QualityGate = z.infer<typeof QualityGateSchema>;

// Task definition -- REQ-012 (id, title, deps, outputs; owner/status at runtime)
export const TaskDefinitionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  deps: z.array(z.string()).default([]),
  outputs: z.array(z.string()).default([]),
  gates: z.array(QualityGateSchema).default([]),
});
export type TaskDefinition = z.infer<typeof TaskDefinitionSchema>;

// Team -- REQ-001 (hard cap 10 agents)
export const TeamSchema = z.object({
  name: z.string().min(1),
  agents: z.array(AgentSchema).min(1).max(10),
});

export type TeamConfig = z.infer<typeof TeamSchema>;

// Root config with refinements: unique agent IDs, unique provider IDs, agent provider references
export const WeaveConfigSchema = z
  .object({
    version: z
      .union([z.literal("1"), z.literal(1)])
      .transform((v) => String(v)),
    team: TeamSchema,
    providers: z.array(ProviderSchema).min(1),
    session: SessionSchema.optional(),
    tasks: z.array(TaskDefinitionSchema).optional(),
  })
  .superRefine((data, ctx) => {
    const agentIds = new Set<string>();
    for (let i = 0; i < data.team.agents.length; i++) {
      const id = data.team.agents[i].id;
      if (agentIds.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate agent ID "${id}"`,
          path: ["team", "agents", i, "id"],
        });
      }
      agentIds.add(id);
    }

    const providerIds = new Set<string>();
    for (let i = 0; i < data.providers.length; i++) {
      const id = data.providers[i].id;
      if (providerIds.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate provider ID "${id}"`,
          path: ["providers", i, "id"],
        });
      }
      providerIds.add(id);
    }

    const definedProviderIds = new Set(data.providers.map((p) => p.id));
    for (let i = 0; i < data.team.agents.length; i++) {
      const providerRef = data.team.agents[i].provider;
      if (!definedProviderIds.has(providerRef)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown provider "${providerRef}"`,
          path: ["team", "agents", i, "provider"],
        });
      }
    }

    const taskIds = data.tasks ? new Set(data.tasks.map((t) => t.id)) : new Set<string>();
    if (data.tasks) {
      for (let i = 0; i < data.tasks.length; i++) {
        const task = data.tasks[i];
        for (const depId of task.deps) {
          if (!taskIds.has(depId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Task "${task.id}" depends on unknown task "${depId}"`,
              path: ["tasks", i, "deps"],
            });
          }
        }
      }
    }
  });

export type WeaveConfig = z.infer<typeof WeaveConfigSchema>;
