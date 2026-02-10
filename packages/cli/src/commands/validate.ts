import { loadConfig } from "@weave/config";

export async function runValidate(configPath: string): Promise<void> {
  try {
    const result = await loadConfig(configPath);
    if (result.warnings.length > 0) {
      for (const w of result.warnings) {
        console.warn(`Warning: ${w.message}`);
      }
    }
    console.log("Config valid.");
  } catch (err) {
    if (err && typeof err === "object" && "toString" in err) {
      console.error(String(err));
    } else {
      console.error(err);
    }
    process.exit(1);
  }
}
