import type {
  FunctionTool,
  ResponseFunctionToolCall,
  ResponseInput,
  ResponseInputItem,
} from 'openai/resources/responses/responses.js';
import type {
  LlmMessage,
  LlmToolCall,
  LlmToolDefinition,
} from '../../../../application/index.js';
import { AppError } from '../../../../shared/index.js';
import type { ToolExecutionResult } from '../../../../application/services/llm-execution/index.js';

/** Contains input items and instructions mapped for OpenAI Responses. */
export interface OpenAiMappedMessages {
  input: ResponseInput;
  instructions?: string;
}

/**
 * Maps neutral history and prompt into Responses API input items.
 * @param history Previous neutral messages.
 * @param prompt Current user prompt, when provided.
 * @param systemPrompt Additional system instruction, when provided.
 * @returns OpenAI input items and optional instructions.
 */
export function mapMessages(
  history: readonly LlmMessage[] = [],
  prompt?: string,
  systemPrompt?: string,
): OpenAiMappedMessages {
  const systemMessages: string[] = [];
  const input: ResponseInput = [];

  for (const message of history) {
    if (message.role === 'system') {
      systemMessages.push(message.content);
      continue;
    }

    input.push(mapMessage(message));
  }

  if (prompt !== undefined) {
    input.push({ role: 'user', content: prompt });
  }

  if (systemPrompt !== undefined) {
    systemMessages.push(systemPrompt);
  }

  return {
    input,
    ...(systemMessages.length > 0
      ? { instructions: systemMessages.join('\n\n') }
      : {}),
  };
}

/**
 * Maps one neutral message into a Responses input item.
 * @param message Neutral message to map.
 * @returns OpenAI Responses input item.
 */
export function mapMessage(message: LlmMessage): ResponseInputItem {
  if (message.role === 'tool' && message.toolCallId !== undefined) {
    return {
      type: 'function_call_output',
      call_id: message.toolCallId,
      output: message.content,
    };
  }

  return {
    role: message.role === 'tool' ? 'user' : message.role,
    content: message.content,
  };
}

/**
 * Maps one neutral tool definition into an OpenAI function tool.
 * @param tool Neutral tool definition.
 * @returns OpenAI function tool.
 */
export function mapTool(tool: LlmToolDefinition): FunctionTool {
  return {
    type: 'function',
    name: tool.name,
    description: tool.description ?? null,
    parameters: tool.inputSchema,
    strict: null,
  };
}

/**
 * Maps all neutral tools while preserving declaration order.
 * @param tools Neutral tool definitions.
 * @returns OpenAI function tools.
 */
export function mapTools(
  tools: readonly LlmToolDefinition[] = [],
): FunctionTool[] {
  return tools.map(mapTool);
}

/**
 * Maps one Responses function call and parses its JSON arguments.
 * @param call OpenAI function call to map.
 * @returns Neutral tool call.
 */
export function mapToolCall(call: ResponseFunctionToolCall): LlmToolCall {
  return {
    id: call.call_id,
    name: call.name,
    arguments: parseArguments(call.arguments),
  };
}

/**
 * Maps one safe execution result into a Responses function output.
 * @param result Safe result returned by the shared tool policy.
 * @returns OpenAI function-call output item.
 */
export function mapToolResult(
  result: ToolExecutionResult,
): ResponseInputItem.FunctionCallOutput {
  return {
    type: 'function_call_output',
    call_id: result.id,
    output: result.content,
  };
}

/**
 * Parses provider arguments and rejects non-object JSON values.
 * @param value JSON arguments returned by OpenAI.
 * @returns Parsed argument object.
 */
function parseArguments(value: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Normalize malformed provider arguments below.
  }

  throw new AppError(
    'The LLM provider returned invalid tool arguments.',
    'LLM_INVALID_RESPONSE',
  );
}
