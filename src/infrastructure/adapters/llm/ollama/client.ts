import { Ollama } from 'ollama';
import type {
  ChatRequest,
  ChatResponse,
  Fetch,
  Message,
  Options,
  ToolCall,
} from 'ollama';
import {
  AppError,
  createProviderError,
  getLlmDefaults,
} from '../../../../shared/index.js';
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
} from '../../../../application/index.js';
import {
  mapMessages,
  mapToolCalls,
  mapToolResult,
  mapTools,
} from './mappers.js';

/** Configures Ollama generation and chat-level request options. */
export interface OllamaChatOptions extends Partial<Options> {
  think?: boolean | 'high' | 'medium' | 'low';
  keep_alive?: string | number;
}

/** Implements Ollama chat, streaming, and iterative tool execution. */
export class OllamaClient implements LlmClient {
  /**
   * Creates an Ollama adapter with host, generation options, and policies.
   * @param client Ollama SDK client.
   * @param model Ollama model name.
   * @param options Default Ollama generation options.
   * @param dependencies Optional limiter and usage tracker.
   */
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

  /**
   * Executes Ollama chat requests and iterative tool messages.
   * @param request Neutral prompt, history, tools, and limits.
   * @returns Normalized response with aggregated usage.
   */
  public async ask(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation before entering the Ollama tool loop.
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
    // Preserve conversation messages while Ollama requests tool results.
    const messages: Message[] = [...mappedMessages.messages];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    try {
      // Repeat chat requests while Ollama returns tool calls.
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        // Consume one limiter unit immediately before the physical chat request.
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

        // Collect assistant text and convert provider tool calls to neutral calls.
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

        // Replay the assistant call, execute tools, and append result messages.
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

      throw createProviderError(error, 'ollama', 'request');
    }
  }

  /**
   * Streams Ollama messages and continues tool calls until completion.
   * @param request Neutral prompt, history, tools, limits, and callback.
   * @returns Normalized streamed response with aggregated usage.
   */
  public async stream(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation before opening the first Ollama stream.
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
      // Repeat streams while tool calls require another chat request.
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        // Consume one physical stream and reconstruct tool-call fragments.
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

        // Convert reconstructed calls and update text, usage, and tool statistics.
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

        // Replay the streamed assistant call, execute tools, and append results.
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

      throw createProviderError(error, 'ollama', 'stream');
    }
  }

  /**
   * Consumes one Ollama stream and merges its tool-call fragments.
   * @param request Ollama chat request.
   * @param originalRequest Original neutral request.
   * @returns Reconstructed stream result.
   */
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
    let streamChunkCount = 0;
    let textChunkCount = 0;
    let lastChunkDone: boolean | undefined;
    let lastChunkContentType: string | undefined;
    let lastChunkToolCallCount = 0;

    try {
      // Consume one limiter unit immediately before opening the physical stream.
      this.dependencies.limiter?.consume();
      const response = await this.client.chat(this.buildChatRequest(
        messages,
        tools,
        true,
        maxTokens,
      ));

      // Read text, merge tool-call fragments, and retain the latest usage counts.
      for await (const chunk of response) {
        streamChunkCount += 1;
        lastChunkDone = chunk.done;
        lastChunkContentType = typeof chunk.message?.content;
        lastChunkToolCallCount = chunk.message?.tool_calls?.length ?? 0;
        validateResponse(chunk);
        if (chunk.message.content.length > 0) {
          textChunkCount += 1;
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
      // Trace only stream-shape metadata; never log prompts, chunks, credentials, or payloads.
      /* console.error('[Ollama streaming trace]', {
        errorCode: error instanceof AppError ? error.code : 'LLM_STREAM_PROVIDER_ERROR',
        streamChunkCount,
        textChunkCount,
        lastChunkDone,
        lastChunkContentType,
        lastChunkToolCallCount,
        inputTokens,
        outputTokens,
      }); */
      if (error instanceof AppError) {
        throw error;
      }

      throw createProviderError(error, 'ollama', 'stream');
    }
  }

  /**
   * Combines configured generation options with the iteration token limit.
   * @param maxTokens Optional iteration output-token limit.
   * @returns Ollama generation options.
   */
  private buildOptions(maxTokens: number | undefined): Partial<Options> {
    const { think: _think, keep_alive: _keepAlive, ...options } = this.defaultOptions;
    return {
      ...options,
      ...(maxTokens !== undefined ? { num_predict: maxTokens } : {}),
    };
  }

  /**
   * Builds the provider request while preserving chat-level options.
   * @param messages Ollama chat messages.
   * @param tools Ollama function tools.
   * @param maxTokens Optional output-token limit.
   * @returns Ollama chat request.
   */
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

  /**
   * Selects the generation-token limit for a direct or tool iteration.
   * @param request Neutral request containing optional limits.
   * @param hasTools Whether tools are available.
   * @returns Generation-token limit.
   */
  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number | undefined {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultOptions.num_predict;
    }

    return request.maxTokens ?? this.defaultOptions.num_predict;
  }
}

/** Contains one consumed Ollama stream and its reconstructed calls. */
interface StreamResult {
  text: string;
  toolCalls: ToolCall[];
  inputTokens: number;
  outputTokens: number;
}

/**
 * Builds and validates one normalized Ollama response.
 * @param response Provider response to normalize.
 * @param toolsUsed Names of tools used during execution.
 * @param toolCalls Tool calls returned by the provider.
 * @returns Neutral LLM response.
 */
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

/**
 * Validates the safe Ollama response fields consumed by the adapter.
 * @param response Ollama response to validate.
 */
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

/**
 * Validates and normalizes one Ollama token counter.
 * @param value Counter reported by Ollama.
 * @param name Counter name used in errors.
 * @returns Non-negative token count.
 */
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

/**
 * Validates an optional positive output-token limit.
 * @param value Optional output-token limit.
 * @param name Limit name used in errors.
 * @returns Validated limit or undefined.
 */
function normalizeOptionalLimit(value: number | undefined, name: string): number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (!Number.isInteger(value) || value < 1) {
    throw new AppError(`The ${name} limit is invalid.`, 'LLM_INVALID_LIMIT');
  }

  return value;
}

/**
 * Validates the supported Ollama generation options.
 * @param options Ollama generation options to validate.
 */
function validateOptions(options: Partial<Options>): void {
  if (options.num_predict !== undefined
    && (!Number.isInteger(options.num_predict) || options.num_predict < 1)) {
    throw new AppError(
      'The Ollama num_predict option is invalid.',
      'LLM_INVALID_CONFIGURATION',
    );
  }
}

/**
 * Normalizes Ollama text for the neutral response contract.
 * @param text Provider text to normalize.
 * @returns Trimmed text with collapsed whitespace.
 */
function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/**
 * Merges one streamed Ollama tool-call fragment into its accumulator.
 * @param previous Previously accumulated tool call.
 * @param current New tool-call fragment.
 * @returns Merged tool call.
 */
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
