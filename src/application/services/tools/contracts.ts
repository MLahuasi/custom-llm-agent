import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
} from '../../ports/index.js';

/** A provider-neutral custom tool definition and its application handler. */
export interface CustomTool {
  /** Definition exposed to an LLM provider. */
  readonly definition: LlmToolDefinition;
  /**
   * Executes one invocation after the registry has selected this tool.
   *
   * @param call Provider-neutral tool invocation.
   * @returns Handler result suitable for the neutral tool executor.
   */
  execute(call: LlmToolCall): Promise<unknown>;
}

/** Immutable application surface for a composed custom-tool catalog. */
export interface CustomToolRegistry {
  /** Provider-neutral definitions offered to an LLM request. */
  readonly definitions: readonly LlmToolDefinition[];
  /** Executor that delegates calls to the registered handlers. */
  readonly executor: LlmToolExecutor;
}
