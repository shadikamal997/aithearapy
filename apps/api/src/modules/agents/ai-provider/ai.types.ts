/**
 * AI Provider Types
 * 
 * Abstraction layer for LLM provider.
 * Makes it easy to swap providers without changing agent code.
 */

export interface AiGenerateOptions {
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
}

export interface AiGenerateResult {
  text: string;
  tokensUsed: number;
  finishReason?: 'stop' | 'length' | 'content_filter';
  model?: string;
}

export interface AiProviderConfig {
  provider: 'openai' | 'anthropic' | 'azure' | 'mock';
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeout?: number;
}

/**
 * Cost tracking
 */
export interface AiUsageMetrics {
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
}
