import { AppError } from '../../../shared/index.js';
import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
} from '../../ports/index.js';
import { executeToolCalls } from '../llm/index.js';
import {
  CUSTOM_TOOL_ERROR_CODES,
} from '../../../shared/index.js';
import type { CustomTool, CustomToolRegistry } from './contracts.js';

/** Immutable registry that composes neutral definitions with custom handlers. */
export class CustomToolRegistryService implements CustomToolRegistry {
  public readonly definitions: readonly LlmToolDefinition[];
  public readonly executor: LlmToolExecutor;

  /**
   * Creates a registry and rejects duplicate or malformed tool definitions.
   *
   * @param tools Tools to expose through the neutral application contract.
   */
  public constructor(tools: readonly CustomTool[]) {
    // Validate and copy the composition before exposing any registry surface.
    const definitions: LlmToolDefinition[] = [];
    const handlers = new Map<string, CustomTool>();
    for (const tool of tools) {
      if (!isCustomTool(tool) || tool.definition.name.trim().length === 0) {
        throw new AppError(
          'The custom tool configuration is invalid.',
          CUSTOM_TOOL_ERROR_CODES.invalidConfiguration,
        );
      }
      if (handlers.has(tool.definition.name)) {
        throw new AppError(
          'Custom tool names must be unique.',
          CUSTOM_TOOL_ERROR_CODES.duplicateName,
        );
      }
      handlers.set(tool.definition.name, tool);
      definitions.push(tool.definition);
    }

    // Freeze the definitions so a composed registry cannot change in flight.
    this.definitions = Object.freeze(definitions);
    this.executor = Object.freeze(new RegistryToolExecutor(handlers));
  }
}

/** Executes one registered tool and reuses the shared multi-call policy. */
class RegistryToolExecutor implements LlmToolExecutor {
  private readonly handlers: ReadonlyMap<string, CustomTool>;

  /**
   * Creates an executor over an immutable handler map.
   *
   * @param handlers Registered handlers keyed by neutral tool name.
   */
  public constructor(handlers: ReadonlyMap<string, CustomTool>) {
    this.handlers = handlers;
  }

  /**
   * Delegates one call to its registered handler.
   *
   * @param call Provider-neutral tool call.
   * @returns Handler output or a safe serialized error.
   */
  public async execute(call: LlmToolCall): Promise<unknown> {
    // Validate the runtime shape because provider payloads are untrusted.
    if (!isToolCall(call) || !isArgumentsObject(call.arguments)) {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.invalidCall);
    }

    const tool = this.handlers.get(call.name);
    if (tool === undefined) {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.unknownTool);
    }

    // Let the registered handler produce its neutral, model-facing result.
    try {
      return await tool.execute(call);
    } catch {
      return serializeRegistryFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/** Checks that a value has the custom-tool shape required by composition. */
function isCustomTool(value: unknown): value is CustomTool {
  if (!isRecord(value) || !isRecord(value.definition)) {
    return false;
  }
  return typeof value.definition.name === 'string' && typeof value.execute === 'function';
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
 * Checks that a value is a non-array object.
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
 * @param code Safe registry error code.
 * @returns Serialized model-facing error.
 */
function serializeRegistryFailure(code: string): string {
  return JSON.stringify({ success: false, error: { code } });
}

/**
 * Executes several calls through the existing provider-neutral execution policy.
 *
 * @param calls Tool calls requested by an LLM provider.
 * @param registry Registry supplying definitions and its single-call executor.
 * @returns Safe results in the original call order.
 */
export function executeRegisteredToolCalls(
  calls: readonly LlmToolCall[],
  registry: CustomToolRegistry,
) {
  return executeToolCalls(calls, {
    definitions: registry.definitions,
    executor: registry.executor,
  });
}
