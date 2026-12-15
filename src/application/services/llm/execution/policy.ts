import {
  AppError,
  LLM_ERROR_CODES,
} from '../../../../shared/index.js';
import type { LlmToolCall } from '../../../ports/index.js';
import type {
  ExecuteToolCallsOptions,
  LlmExecutionUsage,
  ToolExecutionResult,
} from './contracts.js';

const SAFE_MESSAGES = {
  duplicate: 'This tool call was already processed.',
  failed: 'The tool could not be executed.',
  invalidArguments: 'The tool arguments are invalid.',
  unavailable: 'The requested tool is not available.',
} as const;

/**
 * Validates a positive integer limit while keeping errors provider-neutral.
 * @param value Requested limit.
 * @param fallback Default limit when value is undefined.
 * @param name Human-readable limit name.
 * @returns Validated positive integer limit.
 */
export function normalizeLlmLimit(
  value: number | undefined,
  fallback: number,
  name: string,
): number {
  const limit = value ?? fallback;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new AppError(
      `The ${name} limit is invalid.`,
      LLM_ERROR_CODES.invalidLimit,
    );
  }

  return limit;
}

/** Accumulates physical provider requests and token usage for one execution. */
export class LlmUsageAccumulator {
  private readonly totals: LlmExecutionUsage = {
    providerRequests: 0,
    inputTokens: 0,
    outputTokens: 0,
  };

  /**
   * Adds one physical provider request to the aggregate.
   * @param inputTokens Input tokens reported by the provider.
   * @param outputTokens Output tokens reported by the provider.
   */
  public addRequest(inputTokens = 0, outputTokens = 0): void {
    this.totals.providerRequests += 1;
    this.totals.inputTokens += normalizeCounter(inputTokens);
    this.totals.outputTokens += normalizeCounter(outputTokens);
  }

  /**
   * Returns a defensive copy of the accumulated counters.
   * @returns Aggregated requests and token counts.
   */
  public snapshot(): LlmExecutionUsage {
    return { ...this.totals };
  }
}

/**
 * Executes valid tools in parallel and returns safe results in call order.
 * @param calls Neutral tool calls requested by the provider.
 * @param options Available definitions, executor, and deduplication state.
 * @returns Safe execution results in the original order.
 */
export async function executeToolCalls(
  calls: readonly LlmToolCall[],
  options: ExecuteToolCallsOptions,
): Promise<ToolExecutionResult[]> {
  const availableTools = new Set(options.definitions.map((definition) => definition.name));
  const seenCalls = options.seenCalls ?? new Set<string>();

  // Run independent calls concurrently while Promise.all preserves result order.
  return Promise.all(
    calls.map(async (call): Promise<ToolExecutionResult> => {
      const signature = `${call.name}:${stableSerialize(call.arguments)}`;

      // Reject repeated, unavailable, malformed, or unconfigured calls safely.
      if (seenCalls.has(signature)) {
        return errorResult(call, SAFE_MESSAGES.duplicate);
      }
      seenCalls.add(signature);

      if (!availableTools.has(call.name)) {
        return errorResult(call, SAFE_MESSAGES.unavailable);
      }

      if (!isArgumentsObject(call.arguments)) {
        return errorResult(call, SAFE_MESSAGES.invalidArguments);
      }

      if (options.executor === undefined) {
        return errorResult(call, SAFE_MESSAGES.failed);
      }

      // Hide executor failures and serialize successful values for the model.
      try {
        const value = await options.executor.execute(call);
        return {
          id: call.id,
          name: call.name,
          content: serializeResult(value),
          isError: false,
        };
      } catch {
        return errorResult(call, SAFE_MESSAGES.failed);
      }
    }),
  );
}

/**
 * Converts an unknown provider counter into a safe non-negative number.
 * @param value Provider counter to normalize.
 * @returns Non-negative finite counter, or zero.
 */
function normalizeCounter(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

/**
 * Creates a safe model-facing error result for one tool call.
 * @param call Tool call that failed.
 * @param content Safe error text exposed to the model.
 * @returns Error result for the tool call.
 */
function errorResult(call: LlmToolCall, content: string): ToolExecutionResult {
  return { id: call.id, name: call.name, content, isError: true };
}

/**
 * Checks whether tool arguments are a non-array JSON object.
 * @param value Candidate tool arguments.
 * @returns True when the value is a non-array object.
 */
function isArgumentsObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Serializes tool output without exposing serialization exceptions.
 * @param value Tool output to serialize.
 * @returns Model-facing string representation.
 */
function serializeResult(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  try {
    const serialized = JSON.stringify(value);
    return serialized === undefined ? String(value) : serialized;
  } catch {
    return '[Unserializable tool result]';
  }
}

/**
 * Serializes JSON values deterministically for duplicate detection.
 * @param value JSON-compatible value to serialize.
 * @returns Stable serialized representation.
 */
function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`;
  }

  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableSerialize(entry)}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}
