import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
  LlmUsage,
} from '../../../ports/index.js';

/** Stable application error codes shared by all LLM adapters. */
export const LLM_ERROR_CODES = {
  emptyResponse: 'LLM_EMPTY_RESPONSE',
  invalidLimit: 'LLM_INVALID_LIMIT',
  invalidResponse: 'LLM_INVALID_RESPONSE',
  maxIterationsExceeded: 'LLM_MAX_ITERATIONS_EXCEEDED',
  maxToolCallsExceeded: 'LLM_MAX_TOOL_CALLS_EXCEEDED',
  providerError: 'LLM_PROVIDER_ERROR',
  streamProviderError: 'LLM_STREAM_PROVIDER_ERROR',
} as const;

/** Stable error-code union exposed by the shared execution policy. */
export type LlmErrorCode = (typeof LLM_ERROR_CODES)[keyof typeof LLM_ERROR_CODES];

/** Accumulated usage counters for one logical execution. */
export interface LlmExecutionUsage {
  providerRequests: number;
  inputTokens: number;
  outputTokens: number;
}

/** Safe result returned to a provider mapper after tool execution. */
export interface ToolExecutionResult {
  id: string;
  name: string;
  content: string;
  isError: boolean;
}

/** Configuration required to execute provider-neutral tool calls. */
export interface ExecuteToolCallsOptions {
  definitions: readonly LlmToolDefinition[];
  executor?: LlmToolExecutor;
  seenCalls?: Set<string>;
}

/** Optional cross-cutting policies used around physical provider calls. */
export interface LlmExecutionDependencies {
  limiter?: { consume(): void };
  tracker?: { record(usage: LlmUsage): void };
}

export type { LlmToolCall };
