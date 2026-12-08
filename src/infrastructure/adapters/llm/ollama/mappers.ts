import type { Message, Tool, ToolCall } from 'ollama';
import type {
  LlmMessage,
  LlmToolCall,
  LlmToolDefinition,
} from '../../../../application/index.js';
import type { ToolExecutionResult } from '../../../../application/services/llm-execution/index.js';

/** Contains messages mapped for Ollama chat requests. */
export interface OllamaMappedMessages {
  messages: Message[];
}

/**
 * Maps neutral history and prompt into Ollama chat messages.
 * @param history Previous neutral messages.
 * @param prompt Current user prompt, when provided.
 * @param systemPrompt Additional system instruction, when provided.
 * @returns Ollama-compatible chat messages.
 */
export function mapMessages(
  history: readonly LlmMessage[] = [],
  prompt?: string,
  systemPrompt?: string,
): OllamaMappedMessages {
  const systemMessages: string[] = [];
  const messages: Message[] = [];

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
 * Maps one neutral message into an Ollama message.
 * @param message Neutral message to map.
 * @returns Ollama-compatible message.
 */
export function mapMessage(message: LlmMessage): Message {
  if (message.role === 'tool') {
    return {
      role: 'tool',
      content: message.content,
      ...(message.toolName !== undefined ? { tool_name: message.toolName } : {}),
    };
  }

  return {
    role: message.role,
    content: message.content,
  };
}

/**
 * Maps one neutral tool definition into an Ollama function tool.
 * @param tool Neutral tool definition.
 * @returns Ollama-compatible function tool.
 */
export function mapTool(tool: LlmToolDefinition): Tool {
  return {
    type: 'function',
    function: {
      name: tool.name,
      ...(tool.description !== undefined ? { description: tool.description } : {}),
      parameters: tool.inputSchema as Tool['function']['parameters'],
    },
  };
}

/**
 * Maps all neutral tools while preserving declaration order.
 * @param tools Neutral tool definitions.
 * @returns Ollama-compatible tools.
 */
export function mapTools(
  tools: readonly LlmToolDefinition[] = [],
): Tool[] {
  return tools.map(mapTool);
}

/**
 * Maps one Ollama tool call and assigns a stable neutral identifier.
 * @param call Ollama tool call to map.
 * @param index Position used to build a stable identifier.
 * @returns Neutral tool call.
 */
export function mapToolCall(call: ToolCall, index: number): LlmToolCall {
  return {
    id: `${call.function.name}-${index}`,
    name: call.function.name,
    arguments: call.function.arguments,
  };
}

/**
 * Maps all Ollama tool calls while preserving provider order.
 * @param calls Ollama tool calls to map.
 * @returns Neutral tool calls.
 */
export function mapToolCalls(
  calls: readonly ToolCall[] = [],
): LlmToolCall[] {
  return calls.map(mapToolCall);
}

/**
 * Maps one safe execution result into an Ollama tool message.
 * @param result Safe result returned by the shared tool policy.
 * @returns Ollama-compatible tool message.
 */
export function mapToolResult(result: ToolExecutionResult): Message {
  return {
    role: 'tool',
    content: result.content,
    tool_name: result.name,
  };
}
