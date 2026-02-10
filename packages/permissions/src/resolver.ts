import {
  type PermissionSet,
  type PermissionOverlay,
  mergePermissions,
} from "./types.js";

/**
 * Resolves permissions for an agent: config (base) + CLI overrides + REPL overrides.
 * REQ-015: Config < CLI flags < REPL /allow.
 */
export class PermissionResolver {
  private readonly cliOverrides: PermissionOverlay;
  private replOverridesByAgent = new Map<string, PermissionOverlay>();

  constructor(cliOverrides?: PermissionOverlay) {
    this.cliOverrides = cliOverrides ?? {};
  }

  /**
   * Set REPL override for an agent (e.g. /allow shell for agentId).
   */
  setReplOverrides(agentId: string, overrides: PermissionOverlay): void {
    this.replOverridesByAgent.set(agentId, overrides);
  }

  /**
   * Get resolved permissions for an agent.
   */
  resolveForAgent(
    _agentId: string,
    configPermissions: PermissionSet,
    cliOverrides?: PermissionOverlay,
    replOverrides?: PermissionOverlay
  ): PermissionSet {
    const base = configPermissions;
    const afterCli = mergePermissions(base, cliOverrides ?? this.cliOverrides);
    const repl = replOverrides ?? this.replOverridesByAgent.get(_agentId);
    return mergePermissions(afterCli, repl);
  }
}
