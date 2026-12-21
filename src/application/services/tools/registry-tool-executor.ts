import type {
  LlmToolCall,
  LlmToolExecutor,
} from '../../ports/index.js';
import { CUSTOM_TOOL_ERROR_CODES } from '../../../shared/index.js';
import type { CustomTool } from './contracts.js';

/** Executes neutral tool calls against a fixed set of registered handlers. */
export class RegistryToolExecutor implements LlmToolExecutor {
  private readonly handlers: ReadonlyMap<string, CustomTool>;

  /**
   * Creates an executor over handlers composed by the registry.
   *
   * @param handlers Registered handlers keyed by their tool name.
   */
  public constructor(handlers: ReadonlyMap<string, CustomTool>) {
    this.handlers = handlers;
  }

  /**
   * Dispatches one call and hides unexpected handler failures.
   *
   * @param call Provider-neutral tool invocation.
   * @returns Handler output or a safe serialized registry error.
   */
  public async execute(call: LlmToolCall): Promise<unknown> {
    // Reject malformed provider payloads before selecting a handler.
    if (!isToolCall(call) || !isArgumentsObject(call.arguments)) {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.invalidCall);
    }

    const tool = this.handlers.get(call.name);
    if (tool === undefined) {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.unknownTool);
    }

    // Keep internal handler details out of the model-facing result.
    try {
      return await tool.execute(call);
    } catch {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/**
 * Checks that a runtime value has the neutral tool-call shape.
 *
 * @param value Candidate provider payload.
 * @returns Whether the value can be used as a neutral tool call.
 */
function isToolCall(value: unknown): value is LlmToolCall {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    'arguments' in value
  );
}

/**
 * Checks that tool arguments are a non-array object.
 *
 * @param value Candidate arguments.
 * @returns Whether the value is a JSON object shape.
 */
function isArgumentsObject(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}

/**
 * Checks that a value is a non-array object record.
 *
 * @param value Candidate value.
 * @returns Whether the value is an object record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Serializes a registry error without exposing internal execution details.
 *
 * @param code Stable registry error code.
 * @returns Serialized model-facing error.
 */
function serializeRegistryFailure(code: string): string {
  return JSON.stringify({ success: false, error: { code } });
}
