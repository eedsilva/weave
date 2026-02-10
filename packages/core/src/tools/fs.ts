import { writeFile, rm } from "node:fs/promises";

export async function runFsWrite(
  targetPath: string,
  content: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await writeFile(targetPath, content, "utf-8");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runFsDelete(
  targetPath: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await rm(targetPath, { force: true });
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
