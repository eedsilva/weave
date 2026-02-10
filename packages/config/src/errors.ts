export interface ConfigIssue {
  path: (string | number)[];
  message: string;
  code?: string | undefined;
}

/**
 * Multi-issue config validation error. Maps from ZodError.issues.
 */
export class WeaveConfigError extends Error {
  readonly filePath: string;
  readonly issues: ConfigIssue[];

  constructor(filePath: string, issues: ConfigIssue[]) {
    const first = issues[0];
    const summary =
      issues.length === 1
        ? first?.message ?? "Validation failed"
        : `${issues.length} validation errors`;
    super(`${filePath}: ${summary}`);
    this.name = "WeaveConfigError";
    this.filePath = filePath;
    this.issues = issues;
    Object.setPrototypeOf(this, WeaveConfigError.prototype);
  }

  /**
   * Pretty multi-line output for CLI.
   * Example:
   *   weave.yaml: 3 validation errors
   *     team.agents[0].id: Required (missing_field)
   *     team.agents[1].provider: Unknown provider "foo" (invalid_reference)
   *     providers[0].id: Duplicate provider ID "openai" (duplicate_id)
   */
  override toString(): string {
    const lines = [`${this.filePath}: ${this.issues.length} validation error(s)`];
    for (const issue of this.issues) {
      const pathStr = formatPath(issue.path);
      const codeStr = issue.code ? ` (${issue.code})` : "";
      lines.push(`  ${pathStr}: ${issue.message}${codeStr}`);
    }
    return lines.join("\n");
  }
}

function formatPath(path: (string | number)[]): string {
  if (path.length === 0) return "(root)";
  const parts: string[] = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    if (typeof p === "number") {
      parts.push(`[${p}]`);
    } else {
      const needDot = parts.length > 0 && typeof path[i - 1] !== "number";
      parts.push(needDot ? `.${p}` : p);
    }
  }
  return parts.join("");
}
