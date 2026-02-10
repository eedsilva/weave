/**
 * REQ-014 / REQ-015: For git read_only, only allow hardcoded read-only commands.
 * Write verbs (add, commit, push, reset, checkout that changes refs, merge, revert, etc.) are rejected.
 */
const READ_ONLY_GIT_COMMANDS = new Set([
  "status",
  "diff",
  "log",
  "show",
  "rev-parse",
  "branch",
  "tag",
  "blame",
  "ls-files",
  "ls-tree",
  "show-ref",
  "config", // read-only when getting; we allow for reading
  "help",
  "--version",
]);

/**
 * Returns true only if the git command is in the read-only allowlist.
 * command: first argument after "git" (e.g. "status", "diff").
 * args: remaining args (for future use e.g. branch -a vs branch -d).
 */
export function allowedReadOnly(command: string, args: string[]): boolean {
  const normalized = command.trim().toLowerCase().replace(/^git[- ]?/, "");
  if (!READ_ONLY_GIT_COMMANDS.has(normalized)) return false;
  // Reject dangerous branch/tag usage: -d, -D, -m, -f
  if ((normalized === "branch" || normalized === "tag") && args.some((a) => a === "-d" || a === "-D" || a === "-m" || a === "-f")) {
    return false;
  }
  return true;
}
