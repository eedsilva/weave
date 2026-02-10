import type { Provider, ProviderRequest, ProviderResponse, Usage } from "./types.js";

/**
 * Anthropic adapter. Reads API key from process.env[apiKeyEnv]. REQ-002.
 */
export function createAnthropicProvider(apiKeyEnv: string): Provider {
  return {
    async complete(request: ProviderRequest): Promise<ProviderResponse> {
      const apiKey = process.env[apiKeyEnv];
      if (!apiKey) {
        throw new Error(`Missing API key: set environment variable ${apiKeyEnv}`);
      }
      const Anthropic = (await import("@anthropic-ai/sdk")).default;
      const client = new Anthropic({ apiKey });
      const system = request.messages.find((m) => m.role === "system")?.content;
      const msgs = request.messages.filter((m) => m.role !== "system");
      const response = await client.messages.create({
        model: request.model,
        max_tokens: request.maxTokens ?? 4096,
        system: system ?? "",
        messages: msgs.map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.content,
        })),
      });
      const textBlock = response.content.find((b) => b.type === "text");
      const content = textBlock && textBlock.type === "text" ? textBlock.text : "";
      const usage: Usage | undefined =
        response.usage != null
          ? {
              promptTokens: response.usage.input_tokens,
              completionTokens: response.usage.output_tokens,
              totalTokens: response.usage.input_tokens + response.usage.output_tokens,
            }
          : undefined;
      const res: ProviderResponse = { content };
      if (usage !== undefined) res.usage = usage;
      return res;
    },
  };
}
