import type { Provider, ProviderRequest, ProviderResponse, Usage } from "./types.js";

/**
 * OpenAI adapter. Reads API key from process.env[apiKeyEnv]. REQ-002.
 */
export function createOpenAIProvider(apiKeyEnv: string, _model?: string): Provider {
  return {
    async complete(request: ProviderRequest): Promise<ProviderResponse> {
      const apiKey = process.env[apiKeyEnv];
      if (!apiKey) {
        throw new Error(`Missing API key: set environment variable ${apiKeyEnv}`);
      }
      const OpenAI = (await import("openai")).default;
      const client = new OpenAI({ apiKey });
      const completion = await client.chat.completions.create({
        model: request.model,
        messages: request.messages.map((m) => ({ role: m.role as "user" | "assistant" | "system", content: m.content })),
        max_tokens: request.maxTokens ?? 4096,
      });
      const choice = completion.choices[0];
      const content = choice?.message?.content ?? "";
      const usage: Usage | undefined = completion.usage
        ? {
            promptTokens: completion.usage.prompt_tokens,
            completionTokens: completion.usage.completion_tokens,
            totalTokens: completion.usage.total_tokens,
          }
        : undefined;
      const res: ProviderResponse = { content };
      if (usage !== undefined) res.usage = usage;
      return res;
    },
  };
}
