import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { ZodError } from "zod";
import { defaultPermissions } from "./defaults.js";
import { WeaveConfigError, type ConfigIssue } from "./errors.js";
import {
  WeaveConfigSchema,
  type WeaveConfig,
  type AgentConfig,
  type ProviderConfig,
  type PermissionConfig,
} from "./schema.js";

export interface ConfigWarning {
  code: string;
  message: string;
}

export interface LoadConfigResult {
  config: WeaveConfig;
  providersById: Map<string, ProviderConfig>;
  warnings: ConfigWarning[];
}

const SOFT_CAP_AGENTS = 4;

/**
 * Load and validate Weave config from a YAML file.
 * Throws WeaveConfigError on parse/validation failure.
 * Resolves promptFile to absolute path (relative to config file dir); does not read file content.
 */
export async function loadConfig(filePath: string): Promise<LoadConfigResult> {
  let raw: string;
  try {
    raw = await readFile(filePath, "utf-8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new WeaveConfigError(filePath, [
      { path: [], message: `Failed to read file: ${message}`, code: "read_error" },
    ]);
  }

  let parsed: unknown;
  try {
    parsed = parseYaml(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new WeaveConfigError(filePath, [
      { path: [], message: `Invalid YAML: ${message}`, code: "parse_error" },
    ]);
  }

  const parseResult = WeaveConfigSchema.safeParse(parsed);
  if (!parseResult.success) {
    const issues = zodIssuesToConfigIssues(parseResult.error);
    throw new WeaveConfigError(filePath, issues);
  }

  let config = parseResult.data;
  const configDir = dirname(filePath);

  config = applyDefaultsAndResolvePaths(config, configDir);
  const providersById = buildProvidersById(config);
  const warnings = collectWarnings(config);

  return { config, providersById, warnings };
}

/** @deprecated Use loadConfig. */
export const loadConfigAsync = loadConfig;

function zodIssuesToConfigIssues(zodError: ZodError): ConfigIssue[] {
  return zodError.issues.map((issue) => {
    const out: ConfigIssue = {
      path: issue.path as (string | number)[],
      message: issue.message,
    };
    if (typeof issue.code === "string") {
      out.code = issue.code;
    }
    return out;
  });
}

function applyDefaultsAndResolvePaths(
  config: WeaveConfig,
  configDir: string
): WeaveConfig {
  const agents: AgentConfig[] = config.team.agents.map((agent) => {
    const permissions: PermissionConfig =
      agent.permissions ?? defaultPermissions;
    if (agent.promptFile !== undefined) {
      return {
        ...agent,
        permissions,
        prompt: undefined,
        promptFile: resolve(configDir, agent.promptFile),
      };
    }
    return {
      ...agent,
      permissions,
      prompt: agent.prompt,
      promptFile: undefined,
    };
  });

  return {
    ...config,
    team: {
      ...config.team,
      agents,
    },
  };
}

function buildProvidersById(config: WeaveConfig): Map<string, ProviderConfig> {
  const map = new Map<string, ProviderConfig>();
  for (const p of config.providers) {
    map.set(p.id, p);
  }
  return map;
}

function collectWarnings(config: WeaveConfig): ConfigWarning[] {
  const warnings: ConfigWarning[] = [];
  if (config.team.agents.length > SOFT_CAP_AGENTS) {
    warnings.push({
      code: "soft_cap_agents",
      message: `Team has ${config.team.agents.length} agents (default soft cap is ${SOFT_CAP_AGENTS}). Consider reducing for predictable resource use.`,
    });
  }
  return warnings;
}
