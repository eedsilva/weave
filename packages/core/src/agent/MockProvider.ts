import type { LLMProvider, ProviderContext } from "./types.js";

/**
 * Deterministic provider for testing. Returns scripted or fixed response.
 * No network; no API keys.
 */
export class MockProvider implements LLMProvider {
  private response: string | ((context: ProviderContext) => string);

  constructor(response: string | ((context: ProviderContext) => string)) {
    this.response = response;
  }

  async complete(context: ProviderContext): Promise<string> {
    if (typeof this.response === "function") {
      return this.response(context);
    }
    return this.response;
  }
}
