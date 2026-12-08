import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
} from '../../../application/index.js';
import {
  executeToolCalls as executeSharedToolCalls,
  LlmUsageAccumulator,
  normalizeLlmLimit,
} from '../../../application/services/llm-execution/index.js';

export { LlmUsageAccumulator, normalizeLlmLimit };
export type { ToolExecutionResult } from '../../../application/services/llm-execution/index.js';

/** @deprecated Provider adapters should import the application policy directly. */
export function executeToolCalls(
  calls: readonly LlmToolCall[],
  definitions: readonly LlmToolDefinition[],
  executor?: LlmToolExecutor,
  seenCalls: Set<string> = new Set<string>(),
) {
  return executeSharedToolCalls(calls, {
    definitions,
    executor,
    seenCalls,
  });
}
