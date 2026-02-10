import type { ProviderConfig } from "@weave/config";
import type { Provider } from "./types.js";
import { createAnthropicProvider } from "./anthropic.js";
import { createOpenAIProvider } from "./openai.js";
import { createOpenAICompatibleProvider } from "./openai-compatible.js";

/**
 * Returns a provider for the given config. Reads API key from process.env[config.apiKeyEnv]. REQ-002.
 */
export function getProvider(config: ProviderConfig): Provider {
  switch (config.type) {
    case "openai":
      return createOpenAIProvider(config.apiKeyEnv);
    case "anthropic":
      return createAnthropicProvider(config.apiKeyEnv);
    case "openai_compatible": {
      const baseUrl = config.baseUrl ?? "http://localhost:11434/v1";
      return createOpenAICompatibleProvider(baseUrl, config.apiKeyEnv);
    }
    default:
      throw new Error(`Unknown provider type: ${(config as { type: string }).type}`);
  }
}
