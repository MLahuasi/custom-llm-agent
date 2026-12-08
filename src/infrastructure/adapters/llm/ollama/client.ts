import { Ollama } from 'ollama';
import type {
  ChatRequest,
  ChatResponse,
  Fetch,
  Message,
  Options,
  ToolCall,
} from 'ollama';
import { AppError, getLlmDefaults } from '../../../../shared/index.js';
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
import {
  mapMessages,
  mapToolCalls,
  mapToolResult,
  mapTools,
} from './mappers.js';

const PROVIDER_ERROR_CODE = 'LLM_PROVIDER_ERROR';

export interface OllamaChatOptions extends Partial<Options> {
  think?: boolean | 'high' | 'medium' | 'low';
  keep_alive?: string | number;
}

export class OllamaClient implements LlmClient {
  private readonly client: Ollama;

  public constructor(
    host: string,
    private readonly model: string,
    private readonly defaultOptions: OllamaChatOptions = {},
    fetchImplementation: Fetch = fetch,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {
    if (host.trim().length === 0) {
      throw new AppError('The Ollama host is required.', 'LLM_INVALID_CONFIGURATION');
    }
    if (model.trim().length === 0) {
      throw new AppError('The Ollama model is required.', 'LLM_INVALID_CONFIGURATION');
    }
    validateOptions(defaultOptions);
    this.client = new Ollama({ host, fetch: fetchImplementation });
  }

  public async ask(request: LlmRequest): Promise<LlmResponse> {
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    normalizeOptionalLimit(request.maxTokens, 'maxTokens');
    normalizeOptionalLimit(request.maxTokensTools, 'maxTokensTools');
    const defaults = getLlmDefaults();
    const maxIterations = normalizeLlmLimit(request.maxIterations, defaults.maxIterations, 'maxIterations');
    const maxToolCalls = normalizeLlmLimit(request.maxToolCalls, defaults.maxToolCalls, 'maxToolCalls');
    const messages: Message[] = [...mappedMessages.messages];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    try {
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        this.dependencies.limiter?.consume();
        const response = await this.client.chat(this.buildChatRequest(
          messages,
          tools,
          false,
          this.maxTokensForIteration(request, tools.length > 0),
        ));

        validateResponse(response);
        usageAccumulator.addRequest(
          normalizeTokenCount(response.prompt_eval_count, 'prompt_eval_count'),
          normalizeTokenCount(response.eval_count, 'eval_count'),
        );

        if (response.message.content.length > 0) {
          textParts.push(response.message.content);
        }

        const toolCalls = response.message.tool_calls ?? [];
        const mappedCalls = mapToolCalls(toolCalls);
        toolCallCount += mappedCalls.length;
        mappedCalls.forEach((call) => toolsUsed.add(call.name));

        if (mappedCalls.length === 0) {
          const usage = usageAccumulator.snapshot();
          const result = createResponse(
            textParts,
            usage.providerRequests,
            usage.inputTokens,
            usage.outputTokens,
            toolsUsed,
            toolCallCount,
            this.model,
          );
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

        messages.push({
          role: 'assistant',
          content: response.message.content,
          tool_calls: toolCalls,
        });
        const results = await executeToolCalls(
          mappedCalls,
          {
            definitions: request.tools ?? [],
            executor: request.toolExecutor,
            seenCalls: seenToolCalls,
          },
        );
        messages.push(...results.map(mapToolResult));
      }

      throw new AppError(
        'The maximum number of LLM iterations was exceeded.',
        'LLM_MAX_ITERATIONS_EXCEEDED',
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError('The LLM provider request failed.', PROVIDER_ERROR_CODE);
    }
  }

  public async stream(request: LlmRequest): Promise<LlmResponse> {
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    normalizeOptionalLimit(request.maxTokens, 'maxTokens');
    normalizeOptionalLimit(request.maxTokensTools, 'maxTokensTools');
    const defaults = getLlmDefaults();
    const maxIterations = normalizeLlmLimit(request.maxIterations, defaults.maxIterations, 'maxIterations');
    const maxToolCalls = normalizeLlmLimit(request.maxToolCalls, defaults.maxToolCalls, 'maxToolCalls');
    const messages: Message[] = [...mappedMessages.messages];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    try {
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        const streamed = await this.consumeStream(
          messages,
          tools,
          this.maxTokensForIteration(request, tools.length > 0),
          request.onChunk,
        );
        usageAccumulator.addRequest(streamed.inputTokens, streamed.outputTokens);
        if (streamed.text.length > 0) {
          textParts.push(streamed.text);
        }

        const mappedCalls = mapToolCalls(streamed.toolCalls);
        toolCallCount += mappedCalls.length;
        mappedCalls.forEach((call) => toolsUsed.add(call.name));

        if (mappedCalls.length === 0) {
          const usage = usageAccumulator.snapshot();
          const result = createResponse(
            textParts,
            usage.providerRequests,
            usage.inputTokens,
            usage.outputTokens,
            toolsUsed,
            toolCallCount,
            this.model,
          );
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

        messages.push({
          role: 'assistant',
          content: streamed.text,
          tool_calls: streamed.toolCalls,
        });
        const results = await executeToolCalls(
          mappedCalls,
          {
            definitions: request.tools ?? [],
            executor: request.toolExecutor,
            seenCalls: seenToolCalls,
          },
        );
        messages.push(...results.map(mapToolResult));
      }

      throw new AppError(
        'The maximum number of LLM iterations was exceeded.',
        'LLM_MAX_ITERATIONS_EXCEEDED',
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError('The LLM provider stream failed.', 'LLM_STREAM_PROVIDER_ERROR');
    }
  }

  private async consumeStream(
    messages: Message[],
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
    onChunk: LlmRequest['onChunk'],
  ): Promise<StreamResult> {
    const textParts: string[] = [];
    const toolCalls = new Map<number, ToolCall>();
    const callbackPromises: Promise<unknown>[] = [];
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      this.dependencies.limiter?.consume();
      const response = await this.client.chat(this.buildChatRequest(
        messages,
        tools,
        true,
        maxTokens,
      ));

      for await (const chunk of response) {
        validateResponse(chunk);
        if (chunk.message.content.length > 0) {
          textParts.push(chunk.message.content);
          if (onChunk !== undefined) {
            callbackPromises.push(Promise.resolve(onChunk(chunk.message.content)));
          }
        }

        for (const [index, toolCall] of (chunk.message.tool_calls ?? []).entries()) {
          toolCalls.set(index, mergeToolCall(toolCalls.get(index), toolCall));
        }
        if (chunk.prompt_eval_count !== undefined) {
          inputTokens = normalizeTokenCount(chunk.prompt_eval_count, 'prompt_eval_count');
        }
        if (chunk.eval_count !== undefined) {
          outputTokens = normalizeTokenCount(chunk.eval_count, 'eval_count');
        }
      }

      await Promise.all(callbackPromises);
      return {
        text: normalizeText(textParts.join('')),
        toolCalls: [...toolCalls.values()],
        inputTokens,
        outputTokens,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError('The LLM provider stream failed.', 'LLM_STREAM_PROVIDER_ERROR');
    }
  }

  private buildOptions(maxTokens: number | undefined): Partial<Options> {
    const { think: _think, keep_alive: _keepAlive, ...options } = this.defaultOptions;
    return {
      ...options,
      ...(maxTokens !== undefined ? { num_predict: maxTokens } : {}),
    };
  }

  private buildChatRequest(
    messages: Message[],
    tools: ReturnType<typeof mapTools>,
    stream: false,
    maxTokens: number | undefined,
  ): ChatRequest & { stream?: false };
  private buildChatRequest(
    messages: Message[],
    tools: ReturnType<typeof mapTools>,
    stream: true,
    maxTokens: number | undefined,
  ): ChatRequest & { stream: true };
  private buildChatRequest(
    messages: Message[],
    tools: ReturnType<typeof mapTools>,
    stream: boolean,
    maxTokens: number | undefined,
  ): ChatRequest {
    return {
      model: this.model,
      messages,
      stream,
      ...(this.defaultOptions.think !== undefined ? { think: this.defaultOptions.think } : {}),
      ...(this.defaultOptions.keep_alive !== undefined
        ? { keep_alive: this.defaultOptions.keep_alive }
        : {}),
      ...(tools.length > 0 ? { tools } : {}),
      options: this.buildOptions(maxTokens),
    };
  }

  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number | undefined {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultOptions.num_predict;
    }

    return request.maxTokens ?? this.defaultOptions.num_predict;
  }
}

interface StreamResult {
  text: string;
  toolCalls: ToolCall[];
  inputTokens: number;
  outputTokens: number;
}

function createResponse(
  textParts: readonly string[],
  providerRequests: number,
  inputTokens: number,
  outputTokens: number,
  toolsUsed: ReadonlySet<string>,
  toolCallCount: number,
  model: string,
): LlmResponse {
  const text = normalizeText(textParts.join(' '));
  if (text.length === 0 && toolCallCount === 0) {
    throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
  }

  return {
    text,
    usage: {
      provider: 'ollama',
      model,
      providerRequests,
      inputTokens,
      outputTokens,
    },
    toolsUsed: [...toolsUsed],
    toolCallCount,
  };
}

function validateResponse(response: ChatResponse): void {
  if (
    response === null
    || typeof response !== 'object'
    || typeof response.done !== 'boolean'
    || response.message === null
    || typeof response.message !== 'object'
    || typeof response.message.content !== 'string'
  ) {
    throw new AppError(
      'The LLM provider returned an invalid response.',
      'LLM_INVALID_RESPONSE',
    );
  }

  if (response.message.tool_calls !== undefined) {
    if (!Array.isArray(response.message.tool_calls)) {
      throw new AppError(
        'The LLM provider returned invalid tool calls.',
        'LLM_INVALID_RESPONSE',
      );
    }

    for (const toolCall of response.message.tool_calls) {
      if (
        toolCall === null
        || typeof toolCall !== 'object'
        || toolCall.function === undefined
        || typeof toolCall.function.name !== 'string'
        || typeof toolCall.function.arguments !== 'object'
        || toolCall.function.arguments === null
        || Array.isArray(toolCall.function.arguments)
      ) {
        throw new AppError(
          'The LLM provider returned an invalid tool call.',
          'LLM_INVALID_RESPONSE',
        );
      }
    }
  }
}

function normalizeTokenCount(value: unknown, name: string): number {
  if (value === undefined) {
    return 0;
  }

  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
    return value;
  }

  throw new AppError(
    `The LLM provider returned invalid ${name}.`,
    'LLM_INVALID_RESPONSE',
  );
}

function normalizeOptionalLimit(value: number | undefined, name: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!Number.isInteger(value) || value < 1) {
    throw new AppError(`The ${name} limit is invalid.`, 'LLM_INVALID_LIMIT');
  }

  return value;
}

function validateOptions(options: Partial<Options>): void {
  if (options.num_predict !== undefined
    && (!Number.isInteger(options.num_predict) || options.num_predict < 1)) {
    throw new AppError(
      'The Ollama num_predict option is invalid.',
      'LLM_INVALID_CONFIGURATION',
    );
  }
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function mergeToolCall(previous: ToolCall | undefined, current: ToolCall): ToolCall {
  if (previous === undefined) {
    return current;
  }

  return {
    function: {
      name: current.function.name || previous.function.name,
      arguments: {
        ...previous.function.arguments,
        ...current.function.arguments,
      },
    },
  };
}
