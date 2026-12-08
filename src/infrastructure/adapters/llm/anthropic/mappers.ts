import type {
  MessageParam,
  Tool,
} from '@anthropic-ai/sdk/resources/messages.js';
import type {
  LlmMessage,
  LlmToolDefinition,
} from '../../../../application/index.js';

/** Contains messages and the optional Anthropic system instruction. */
export interface AnthropicMappedMessages {
  system?: string;
  messages: MessageParam[];
}

/**
 * Maps neutral history and prompt into Anthropic messages and system text.
 * @param history Previous neutral messages.
 * @param prompt Current user prompt, when provided.
 * @param systemPrompt Additional system instruction, when provided.
 * @returns Anthropic messages and the optional top-level system text.
 */
export function mapMessages(
  history: readonly LlmMessage[] = [],
  prompt?: string,
  systemPrompt?: string,
): AnthropicMappedMessages {
  const systemMessages: string[] = [];
  const messages: MessageParam[] = [];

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
    ...(systemMessages.length > 0 ? { system: systemMessages.join('\n\n') } : {}),
    messages,
  };
}

/**
 * Maps one neutral message into the Anthropic message shape.
 * @param message Neutral message to map.
 * @returns Anthropic-compatible message.
 */
export function mapMessage(message: LlmMessage): MessageParam {
  if (message.role === 'tool' && message.toolCallId !== undefined) {
    return {
      role: 'user',
      content: [
        {
          type: 'tool_result',
          tool_use_id: message.toolCallId,
          content: message.content,
        },
      ],
    };
  }

  if (message.role === 'tool') {
    return { role: 'user', content: message.content };
  }

  return {
    role: message.role as 'user' | 'assistant',
    content: message.content,
  };
}

/**
 * Maps one neutral tool definition into Anthropic JSON Schema format.
 * @param tool Neutral tool definition.
 * @returns Anthropic-compatible tool definition.
 */
export function mapTool(tool: LlmToolDefinition): Tool {
  return {
    name: tool.name,
    ...(tool.description !== undefined ? { description: tool.description } : {}),
    input_schema: tool.inputSchema as Tool['input_schema'],
  };
}

/**
 * Maps all neutral tools while preserving declaration order.
 * @param tools Neutral tool definitions.
 * @returns Anthropic-compatible tool definitions.
 */
export function mapTools(tools: readonly LlmToolDefinition[] = []): Tool[] {
  return tools.map(mapTool);
}
