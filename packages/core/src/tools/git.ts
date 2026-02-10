import { exec } from "node:child_process";
import { promisify } from "node:util";
import { allowedReadOnly } from "@weave/permissions";

const execAsync = promisify(exec);

export async function runGitCommand(
  args: string[],
  cwd: string
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const command = args[0];
  const rest = args.slice(1);
  if (!allowedReadOnly(command, rest)) {
    return {
      stdout: "",
      stderr: "Permission denied: git read_only does not allow this command",
      exitCode: 1,
    };
  }
  try {
    const { stdout, stderr } = await execAsync(`git ${args.join(" ")}`, {
      cwd,
      maxBuffer: 1024 * 1024,
    });
    return { stdout: stdout ?? "", stderr: stderr ?? "", exitCode: 0 };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; code?: number };
    return {
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
      exitCode: e.code ?? 1,
    };
  }
}
