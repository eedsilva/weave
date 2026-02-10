export { loadConfig } from "./loader.js";
export type { LoadConfigResult, ConfigWarning } from "./loader.js";
export {
  WeaveConfigSchema,
  type WeaveConfig,
  type TeamConfig,
  type AgentConfig,
  type ProviderConfig,
  type PermissionConfig,
  type SessionConfig,
  type TaskDefinition,
  type QualityGate,
} from "./schema.js";
export { WeaveConfigError, type ConfigIssue } from "./errors.js";
export { defaultPermissions } from "./defaults.js";
