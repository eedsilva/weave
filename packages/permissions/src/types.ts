/** REQ-015: Permission set. Defaults: all false, git read_only. */
export interface PermissionSet {
  shell: boolean;
  fs_write: boolean;
  fs_delete: boolean;
  git: "none" | "read_only" | "full";
}

/** Partial overlay for merging (CLI flags, REPL). */
export type PermissionOverlay = Partial<PermissionSet>;

export const DEFAULT_PERMISSIONS: PermissionSet = {
  shell: false,
  fs_write: false,
  fs_delete: false,
  git: "read_only",
};

/**
 * Merge base with overlay. Overlay wins for any defined key.
 * Hierarchy: config (base) < CLI < REPL.
 */
export function mergePermissions(
  base: PermissionSet,
  overrides: PermissionOverlay | undefined
): PermissionSet {
  if (!overrides) return base;
  return {
    shell: overrides.shell ?? base.shell,
    fs_write: overrides.fs_write ?? base.fs_write,
    fs_delete: overrides.fs_delete ?? base.fs_delete,
    git: overrides.git ?? base.git,
  };
}
