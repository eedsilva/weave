/** REQ-023: usage data for budget tracker */
export interface Usage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ProviderRequest {
  model: string;
  messages: { role: string; content: string }[];
  maxTokens?: number;
}

export interface ProviderResponse {
  content: string;
  usage?: Usage | undefined;
}

export interface Provider {
  complete(request: ProviderRequest): Promise<ProviderResponse>;
}
