import Anthropic from '@anthropic-ai/sdk';
import type {
  ContentBlock,
  Message,
  MessageParam,
} from '@anthropic-ai/sdk/resources/messages.js';
import { AppError } from '../../../../shared/index.js';
import { getLlmDefaults } from '../../../../shared/index.js';
import type {
  LlmClient,
  LlmRequest,
  LlmResponse,
} from '../../../../application/index.js';
import {
  executeToolCalls,
  type LlmExecutionDependencies,
  LlmUsageAccumulator,
  normalizeLlmLimit,
} from '../../../../application/services/llm-execution/index.js';
import { mapMessages, mapTools } from './mappers.js';

const PROVIDER_ERROR_CODE = 'LLM_PROVIDER_ERROR';

export class AnthropicClient implements LlmClient {
  public constructor(
    private readonly client: Anthropic,
    private readonly model: string,
    private readonly defaultMaxTokens = 1024,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  public async ask(request: LlmRequest): Promise<LlmResponse> {
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const messages: MessageParam[] = [...mappedMessages.messages];
    const llmDefaults = getLlmDefaults();
    const maxIterations = normalizeLlmLimit(
      request.maxIterations,
      llmDefaults.maxIterations,
      'maxIterations',
    );
    const maxToolCalls = normalizeLlmLimit(
      request.maxToolCalls,
      llmDefaults.maxToolCalls,
      'maxToolCalls',
    );
    const usage = new LlmUsageAccumulator();
    let toolCallCount = 0;
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();

    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const message = await this.createMessage(
        messages,
        mappedMessages.system,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
      );
      usage.addRequest(message.usage.input_tokens, message.usage.output_tokens);

      const responseText = extractText(message);
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const toolCalls = message.content.filter(isToolUseBlock);
      toolCallCount += toolCalls.length;
      toolCalls.forEach((call) => toolsUsed.add(call.name));

      if (toolCalls.length === 0) {
        const text = normalizeText(textParts.join(''));
        if (text.length === 0) {
          throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
        }

        const result: LlmResponse = {
          text,
          usage: {
            provider: 'anthropic',
            model: this.model,
            ...usage.snapshot(),
          },
          toolsUsed: [...toolsUsed],
          toolCallCount,
        };
        this.dependencies.tracker?.record(result.usage);
        return result;
      }

      if (toolCallCount > maxToolCalls) {
        throw new AppError(
          'The maximum number of tool calls was exceeded.',
          'LLM_MAX_TOOL_CALLS_EXCEEDED',
        );
      }

      if (iteration === maxIterations - 1) {
        throw new AppError(
          'The maximum number of LLM iterations was exceeded.',
          'LLM_MAX_ITERATIONS_EXCEEDED',
        );
      }

      messages.push({ role: 'assistant', content: message.content });
      const results = await executeToolCalls(
        toolCalls.map((call) => ({
          id: call.id,
          name: call.name,
          arguments: toArguments(call.input),
        })),
        {
          definitions: request.tools ?? [],
          executor: request.toolExecutor,
          seenCalls: seenToolCalls,
        },
      );
      messages.push({
        role: 'user',
        content: results.map((result) => ({
          type: 'tool_result',
          tool_use_id: result.id,
          content: result.content,
          ...(result.isError ? { is_error: true } : {}),
        })),
      });
    }

    throw new AppError(
      'The maximum number of LLM iterations was exceeded.',
      'LLM_MAX_ITERATIONS_EXCEEDED',
    );
  }

  public async stream(request: LlmRequest): Promise<LlmResponse> {
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const maxIterations = normalizeLlmLimit(
      request.maxIterations,
      getLlmDefaults().maxIterations,
      'maxIterations',
    );
    const maxToolCalls = normalizeLlmLimit(
      request.maxToolCalls,
      getLlmDefaults().maxToolCalls,
      'maxToolCalls',
    );
    const messages: MessageParam[] = [...mappedMessages.messages];
    const usage = new LlmUsageAccumulator();
    const callbackPromises: Promise<unknown>[] = [];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    let toolCallCount = 0;

    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const message = await this.streamMessage(
        messages,
        mappedMessages.system,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
        request,
        callbackPromises,
      );
      usage.addRequest(message.usage.input_tokens, message.usage.output_tokens);

      const responseText = extractText(message);
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const toolCalls = message.content.filter(isToolUseBlock);
      toolCallCount += toolCalls.length;
      toolCalls.forEach((call) => toolsUsed.add(call.name));

      if (toolCalls.length === 0) {
        await Promise.all(callbackPromises);
        const text = normalizeText(textParts.join(''));
        if (text.length === 0) {
          throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
        }

        const result: LlmResponse = {
          text,
          usage: { provider: 'anthropic', model: this.model, ...usage.snapshot() },
          toolsUsed: [...toolsUsed],
          toolCallCount,
        };
        this.dependencies.tracker?.record(result.usage);
        return result;
      }

      if (toolCallCount > maxToolCalls) {
        throw new AppError(
          'The maximum number of tool calls was exceeded.',
          'LLM_MAX_TOOL_CALLS_EXCEEDED',
        );
      }

      if (iteration === maxIterations - 1) {
        throw new AppError(
          'The maximum number of LLM iterations was exceeded.',
          'LLM_MAX_ITERATIONS_EXCEEDED',
        );
      }

      messages.push({ role: 'assistant', content: message.content });
      const results = await executeToolCalls(
        toolCalls.map((call) => ({
          id: call.id,
          name: call.name,
          arguments: toArguments(call.input),
        })),
        {
          definitions: request.tools ?? [],
          executor: request.toolExecutor,
          seenCalls: seenToolCalls,
        },
      );
      messages.push({
        role: 'user',
        content: results.map((result) => ({
          type: 'tool_result',
          tool_use_id: result.id,
          content: result.content,
          ...(result.isError ? { is_error: true } : {}),
        })),
      });
    }

    throw new AppError(
      'The maximum number of LLM iterations was exceeded.',
      'LLM_MAX_ITERATIONS_EXCEEDED',
    );
  }

  private async streamMessage(
    messages: MessageParam[],
    system: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number,
    request: LlmRequest,
    callbackPromises: Promise<unknown>[],
  ): Promise<Message> {
    try {
      this.dependencies.limiter?.consume();
      const stream = this.client.messages.stream({
        model: this.model,
        max_tokens: maxTokens,
        messages,
        ...(system !== undefined ? { system } : {}),
        ...(tools.length > 0 ? { tools } : {}),
      });

      stream.on('text', (delta) => {
        if (request.onChunk !== undefined) {
          callbackPromises.push(Promise.resolve(request.onChunk(delta)));
        }
      });

      return await stream.finalMessage();
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        'The LLM provider stream failed.',
        'LLM_STREAM_PROVIDER_ERROR',
      );
    }
  }

  private async createMessage(
    messages: MessageParam[],
    system: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<Message> {
    try {
      this.dependencies.limiter?.consume();
      return await this.client.messages.create({
        model: this.model,
        max_tokens: maxTokens ?? this.defaultMaxTokens,
        messages,
        ...(system !== undefined ? { system } : {}),
        ...(tools.length > 0 ? { tools } : {}),
      });
    } catch {
      throw new AppError(
        'The LLM provider request failed.',
        PROVIDER_ERROR_CODE,
      );
    }
  }

  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultMaxTokens;
    }

    return request.maxTokens ?? this.defaultMaxTokens;
  }
}

function extractText(message: Message): string {
  return message.content.filter(isTextBlock).map((block) => block.text).join('');
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function toArguments(input: unknown): Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : input as Record<string, unknown>;
}

function isTextBlock(
  block: ContentBlock,
): block is Extract<ContentBlock, { type: 'text' }> {
  return block.type === 'text';
}

function isToolUseBlock(
  block: ContentBlock,
): block is Extract<ContentBlock, { type: 'tool_use' }> {
  return block.type === 'tool_use';
}
