import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const STATE_FILE = ".weave/state.json";
const PID_FILE = ".weave/weave.pid";

export async function runStop(cwd: string): Promise<void> {
  const statePath = resolve(cwd, STATE_FILE);
  const pidPath = resolve(cwd, PID_FILE);
  try {
    await rm(statePath, { force: true });
  } catch {
    // ignore
  }
  try {
    await rm(pidPath, { force: true });
  } catch {
    // ignore
  }
  console.log("Stopped (state cleared).");
}
