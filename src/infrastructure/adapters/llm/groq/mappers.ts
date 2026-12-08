import type {
  ChatCompletionMessageParam,
  ChatCompletionMessageToolCall,
  ChatCompletionTool,
  ChatCompletionToolMessageParam,
} from 'groq-sdk/resources/chat/completions.js';
import type {
  LlmMessage,
  LlmToolCall,
  LlmToolDefinition,
} from '../../../../application/index.js';
import { AppError } from '../../../../shared/index.js';
import type { ToolExecutionResult } from '../../../../application/services/llm-execution/index.js';

/** Contains messages mapped for Groq Chat Completions. */
export interface GroqMappedMessages {
  messages: ChatCompletionMessageParam[];
}

/**
 * Maps neutral history and prompt into Groq chat messages.
 * @param history Previous neutral messages.
 * @param prompt Current user prompt, when provided.
 * @param systemPrompt Additional system instruction, when provided.
 * @returns Groq-compatible chat messages.
 */
export function mapMessages(
  history: readonly LlmMessage[] = [],
  prompt?: string,
  systemPrompt?: string,
): GroqMappedMessages {
  const systemMessages: string[] = [];
  const messages: ChatCompletionMessageParam[] = [];

  for (const message of history) {
    if (message.role === 'system') {
      systemMessages.push(message.content);
      continue;
    }

    messages.push(mapMessage(message));
  }

  if (prompt !== undefined) {
    messages.push({ role: 'user', content: prompt });
  }

  if (systemPrompt !== undefined) {
    systemMessages.push(systemPrompt);
  }

  return {
    messages: systemMessages.length > 0
      ? [{ role: 'system', content: systemMessages.join('\n\n') }, ...messages]
      : messages,
  };
}

/**
 * Maps one neutral message into the Groq chat message shape.
 * @param message Neutral message to map.
 * @returns Groq-compatible chat message.
 */
export function mapMessage(message: LlmMessage): ChatCompletionMessageParam {
  if (message.role === 'tool' && message.toolCallId !== undefined) {
    return {
      role: 'tool',
      tool_call_id: message.toolCallId,
      content: message.content,
    };
  }

  if (message.role === 'tool') {
    return { role: 'user', content: message.content };
  }

  return {
    role: message.role,
    content: message.content,
  };
}

/**
 * Maps one neutral tool definition into a Groq function tool.
 * @param tool Neutral tool definition.
 * @returns Groq-compatible function tool.
 */
export function mapTool(tool: LlmToolDefinition): ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      ...(tool.description !== undefined ? { description: tool.description } : {}),
      parameters: tool.inputSchema,
    },
  };
}

/**
 * Maps all neutral tools while preserving declaration order.
 * @param tools Neutral tool definitions.
 * @returns Groq-compatible tools.
 */
export function mapTools(
  tools: readonly LlmToolDefinition[] = [],
): ChatCompletionTool[] {
  return tools.map(mapTool);
}

/**
 * Maps one Groq tool call and parses its JSON arguments.
 * @param call Groq function call to map.
 * @returns Neutral tool call.
 */
export function mapToolCall(call: ChatCompletionMessageToolCall): LlmToolCall {
  return {
    id: call.id,
    name: call.function.name,
    arguments: parseArguments(call.function.arguments),
  };
}

/**
 * Maps all Groq tool calls while preserving provider order.
 * @param calls Groq function calls to map.
 * @returns Neutral tool calls.
 */
export function mapToolCalls(
  calls: readonly ChatCompletionMessageToolCall[] = [],
): LlmToolCall[] {
  return calls.map(mapToolCall);
}

/**
 * Maps one safe execution result into a Groq tool message.
 * @param result Safe result returned by the shared tool policy.
 * @returns Groq-compatible tool message.
 */
export function mapToolResult(
  result: ToolExecutionResult,
): ChatCompletionToolMessageParam {
  return {
    role: 'tool',
    tool_call_id: result.id,
    content: result.content,
  };
}

/**
 * Parses provider arguments and rejects non-object JSON values.
 * @param value JSON arguments returned by Groq.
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
