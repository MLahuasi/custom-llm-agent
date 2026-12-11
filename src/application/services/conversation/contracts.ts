import type {
  LlmRequest,
  LlmResponse,
  LlmToolDefinition,
  LlmToolExecutor,
} from '../../ports/index.js';

/** Immutable configuration applied to every request in a conversation. */
export interface ConversationOptions {
  systemPrompt?: string;
  maxTokens?: number;
  maxTokensTools?: number;
  maxIterations?: number;
  maxToolCalls?: number;
}

/** Executes one provider-neutral request for a conversation turn. */
export type ConversationExecutor = (request: LlmRequest) => Promise<LlmResponse>;

/** Optional per-turn tools and streaming callback configuration. */
export interface ConversationTurnOptions {
  tools?: readonly LlmToolDefinition[];
  toolExecutor?: LlmToolExecutor;
  onChunk?: (chunk: string) => unknown | Promise<unknown>;
}

/** Accumulated usage and context information for a conversation. */
export interface ConversationStats {
  turns: number;
  providerRequests: number;
  inputTokens: number;
  outputTokens: number;
  toolCallsLastTurn: number;
  toolsUsedLastTurn: string[];
  estimatedContextTokens: number;
}
