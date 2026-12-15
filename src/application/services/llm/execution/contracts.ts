import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
  LlmUsage,
} from '../../../ports/index.js';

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
export type { LlmErrorCode } from '../../../../shared/index.js';
