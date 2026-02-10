import { readFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { writeFileAtomic } from "@weave/storage";

const LOCKS_FILE = ".weave/locks.json";

export async function runUnlock(cwd: string, filePath: string): Promise<void> {
  const locksPath = resolve(cwd, LOCKS_FILE);
  const resolved = resolve(cwd, filePath);
  let entries: { path: string; pid: number; ttlSeconds: number; createdAt: string }[] = [];
  try {
    const raw = await readFile(locksPath, "utf-8");
    entries = JSON.parse(raw) as typeof entries;
  } catch {
    // no locks file
  }
  const before = entries.length;
  entries = entries.filter((e) => resolve(cwd, e.path) !== resolved);
  if (entries.length === before) {
    console.error(`No lock found for: ${filePath}`);
    process.exit(1);
  }
  await mkdir(dirname(locksPath), { recursive: true });
  await writeFileAtomic(locksPath, JSON.stringify(entries, null, 2), "utf-8");
  console.log(`Unlocked: ${filePath}`);
}
