import type { PermissionConfig } from "./schema.js";

/**
 * Safe default permissions per REQ-015: all disabled, git read_only.
 */
export const defaultPermissions: PermissionConfig = {
  shell: false,
  fs_write: false,
  fs_delete: false,
  git: "read_only",
};
