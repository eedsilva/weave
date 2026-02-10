import { writeFile, rename, copyFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export interface WriteFileAtomicOptions {
  /** If true, copy existing file to path.bak before writing (one backup for recovery). */
  backup?: boolean;
}

/**
 * Write content to path atomically: write to path + ".tmp", then rename.
 * If the process crashes during write, the real file is unchanged.
 * Optionally keeps one backup at path + ".bak" for crash recovery.
 */
export async function writeFileAtomic(
  path: string,
  content: string,
  encoding: BufferEncoding = "utf-8",
  options: WriteFileAtomicOptions = {}
): Promise<void> {
  const tmpPath = path + ".tmp";
  const bakPath = path + ".bak";
  await mkdir(dirname(path), { recursive: true });
  if (options.backup) {
    try {
      await copyFile(path, bakPath);
    } catch {
      // No existing file, skip backup
    }
  }
  await writeFile(tmpPath, content, encoding);
  await rename(tmpPath, path);
}
