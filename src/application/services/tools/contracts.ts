import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
} from '../../ports/index.js';

/** Provider-neutral operation that receives typed arguments and returns typed data. */
export interface ToolAction<TArguments, TResult> {
  /**
   * Executes one validated operation.
   *
   * @param argumentsValue Typed arguments for the action.
   * @returns Typed action result.
   */
  execute(argumentsValue: TArguments): Promise<TResult>;
}

/** Components required to adapt a typed action to the existing LLM tool contract. */
export interface ToolBinding<TArguments, TResult> {
  /** Neutral definition exposed to an LLM provider. */
  readonly definition: LlmToolDefinition;
  /** Typed action invoked after argument parsing succeeds. */
  readonly action: ToolAction<TArguments, TResult>;
  /**
   * Parses untrusted tool arguments.
   *
   * @param value Raw non-array object from a provider call.
   * @returns Typed arguments, or null when validation fails.
   */
  parse(value: Record<string, unknown>): TArguments | null;
  /**
   * Serializes a typed action result for the existing custom-tool contract.
   *
   * @param result Typed action result.
   * @returns Model-facing result.
   */
  serialize(result: TResult): unknown;
  /**
   * Produces the existing model-facing result for invalid arguments.
   *
   * @returns Safe invalid-arguments result.
   */
  invalidArguments(): unknown;
}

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
