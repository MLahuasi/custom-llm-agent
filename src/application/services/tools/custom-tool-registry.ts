import type {
  LlmToolCall,
  LlmToolDefinition,
  LlmToolExecutor,
} from "../../ports/index.js";
import { executeToolCalls } from "../llm/index.js";
import {
  customToolDuplicateNameError,
  customToolInvalidConfigurationError,
} from "../../../shared/index.js";
import type { CustomTool, CustomToolRegistry } from "./contracts.js";
import { RegistryToolExecutor } from "./registry-tool-executor.js";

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
        throw customToolInvalidConfigurationError();
      }
      if (handlers.has(tool.definition.name)) {
        throw customToolDuplicateNameError();
      }
      handlers.set(tool.definition.name, tool);
      definitions.push(tool.definition);
    }

    // Freeze the definitions so a composed registry cannot change in flight.
    this.definitions = Object.freeze(definitions);
    this.executor = Object.freeze(new RegistryToolExecutor(handlers));
  }
}

/** Checks that a value has the custom-tool shape required by composition. */
function isCustomTool(value: unknown): value is CustomTool {
  if (!isRecord(value) || !isRecord(value.definition)) {
    return false;
  }
  return (
    typeof value.definition.name === "string" &&
    typeof value.execute === "function"
  );
}

/**
 * Checks that a value is a non-array object.
 *
 * @param value Candidate value.
 * @returns Whether the value is an object record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
