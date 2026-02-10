import type { Provider, ProviderRequest, ProviderResponse, Usage } from "./types.js";

/**
 * OpenAI-compatible API (e.g. local server). Reads API key from process.env[apiKeyEnv]. REQ-002.
 */
export function createOpenAICompatibleProvider(
  baseUrl: string,
  apiKeyEnv: string
): Provider {
  return {
    async complete(request: ProviderRequest): Promise<ProviderResponse> {
      const apiKey = process.env[apiKeyEnv];
      const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
      const body = {
        model: request.model,
        messages: request.messages,
        max_tokens: request.maxTokens ?? 4096,
      };
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`OpenAI-compatible API error ${response.status}: ${text}`);
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const choice = data.choices?.[0];
      const content = choice?.message?.content ?? "";
      const usage: Usage | undefined = data.usage
        ? {
            promptTokens: data.usage.prompt_tokens ?? 0,
            completionTokens: data.usage.completion_tokens ?? 0,
            totalTokens: data.usage.total_tokens ?? 0,
          }
        : undefined;
      const result: ProviderResponse = { content };
      if (usage !== undefined) result.usage = usage;
      return result;
    },
  };
}
