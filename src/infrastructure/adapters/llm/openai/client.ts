import OpenAI from 'openai';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems.js';
import type {
  Response,
  ResponseFunctionToolCall,
  ResponseInput,
} from 'openai/resources/responses/responses.js';
import { AppError, createProviderError } from '../../../../shared/index.js';
import { getLlmDefaults } from '../../../../shared/index.js';
import type {
  EmbeddingClient,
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
  mapToolCall,
  mapToolResult,
  mapTools,
} from './mappers.js';

/** Implements chat and embeddings through the OpenAI Responses API. */
export class OpenAiClient implements LlmClient, EmbeddingClient {
  /**
   * Creates an OpenAI adapter with injected client and execution policies.
   * @param client OpenAI SDK client.
   * @param model OpenAI model name.
    * @param embeddingModel Optional OpenAI embedding model name.
   * @param defaultMaxTokens Default output-token limit.
   * @param dependencies Optional limiter and usage tracker.
   */
  public constructor(
    private readonly client: OpenAI,
    private readonly model: string,
    private readonly embeddingModel: string | undefined,
    private readonly defaultMaxTokens = 1024,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  /**
   * Generates one embedding through the batch embedding path.
   * @param text Text to vectorize.
   * @returns Embedding vector in provider order.
   */
  public async generateEmbedding(text: string): Promise<number[]> {
    const embeddings = await this.generateEmbeddings([text]);
    return embeddings[0];
  }

  /**
   * Generates and validates embeddings while recording one provider request.
   * @param texts Texts to vectorize.
   * @returns Vectors ordered like the input texts.
   */
  public async generateEmbeddings(
    texts: readonly string[],
  ): Promise<number[][]> {
    // Reject embedding use before input validation or any provider interaction.
    const embeddingModel = this.requireEmbeddingModel();

    // Validate the complete batch before consuming a limiter unit or calling OpenAI.
    validateEmbeddingInputs(texts);

    try {
      // Consume one limiter unit immediately before the physical embedding request.
      this.dependencies.limiter?.consume();
      const response = await this.client.embeddings.create({
        model: embeddingModel,
        input: [...texts],
      });
      if (!Array.isArray(response.data)) {
        throw new AppError(
          'The embedding provider returned an invalid response.',
          'EMBEDDING_INVALID_RESPONSE',
        );
      }
      const data = [...response.data].sort((left, right) => left.index - right.index);

      if (data.length !== texts.length || data.some((item, index) => item.index !== index)) {
        throw new AppError(
          'The embedding provider returned an invalid response.',
          'EMBEDDING_INVALID_RESPONSE',
        );
      }

      // Validate every vector and preserve the input order established by indexes.
      const vectors = data.map((item) => {
        if (!isNumberVector(item.embedding)) {
          throw new AppError(
            'The embedding provider returned an invalid vector.',
            'EMBEDDING_INVALID_RESPONSE',
          );
        }

        return item.embedding;
      });
      this.dependencies.tracker?.record({
        provider: 'openai',
        model: embeddingModel,
        providerRequests: 1,
        inputTokens: normalizeEmbeddingUsage(response.usage?.prompt_tokens),
        outputTokens: 0,
      });
      return vectors;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        'The embedding provider request failed.',
        'EMBEDDING_PROVIDER_ERROR',
      );
    }
  }

  /** Returns the configured embedding model or raises a stable application error.
   *
   * @returns Configured OpenAI embedding model identifier.
   */
  private requireEmbeddingModel(): string {
    if (!this.embeddingModel) {
      throw new AppError(
        'The OpenAI embedding model is not configured.',
        'EMBEDDING_MODEL_NOT_CONFIGURED',
      );
    }

    return this.embeddingModel;
  }

  /**
   * Executes a Responses API request and its iterative function calls.
   * @param request Neutral prompt, history, tools, and limits.
   * @returns Normalized response with aggregated usage.
   */
  public async ask(request: LlmRequest): Promise<LlmResponse> {
    // Convert the neutral request into Responses input items and function tools.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const input: ResponseInput = [...mappedMessages.input];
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
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();

    // Repeat Responses calls while the model requests client-side functions.
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      // Send one physical Responses request for the current conversation state.
      const response = await this.createResponse(
        input,
        mappedMessages.instructions,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
      );
      validateResponse(response);
      const usage = normalizeUsage(response);
      usageAccumulator.addRequest(usage.inputTokens, usage.outputTokens);

      // Collect text and identify function calls before deciding whether to loop.
      const responseText = normalizeText(response.output_text);
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const toolCalls = response.output.filter(isFunctionToolCall);
      toolCallCount += toolCalls.length;
      toolCalls.forEach((call) => toolsUsed.add(call.name));

      if (toolCalls.length === 0) {
        const text = normalizeText(textParts.join(' '));
        if (text.length === 0) {
          throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
        }

        const result: LlmResponse = {
          text,
          usage: {
            provider: 'openai',
            model: this.model,
            ...usageAccumulator.snapshot(),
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

      // Replay every output item so function-call context survives the next call.
      // Replay all model output items, execute functions, and append their outputs.
      input.push(...toResponseInputItems(response.output));
      const results = await executeToolCalls(
        toolCalls.map(mapToolCall),
        {
          definitions: request.tools ?? [],
          executor: request.toolExecutor,
          seenCalls: seenToolCalls,
        },
      );
      input.push(...results.map(mapToolResult));
    }

    throw new AppError(
      'The maximum number of LLM iterations was exceeded.',
      'LLM_MAX_ITERATIONS_EXCEEDED',
    );
  }

  /**
   * Streams text and function-call arguments across all tool iterations.
   * @param request Neutral prompt, history, tools, limits, and callback.
   * @returns Normalized streamed response with aggregated usage.
   */
  public async stream(request: LlmRequest): Promise<LlmResponse> {
    // Convert the neutral request before opening the first Responses stream.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const input: ResponseInput = [...mappedMessages.input];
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
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();

    // Repeat streamed Responses calls while function calls remain unresolved.
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      // Consume one physical stream and reconstruct text and function calls.
      const streamed = await this.consumeStream(
        input,
        mappedMessages.instructions,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
        request.onChunk,
      );
      const response = streamed.response;
      // Streaming reconstructs text from deltas, so output_text may be absent.
      validateResponse(response, false);
      const usage = normalizeUsage(response);
      usageAccumulator.addRequest(usage.inputTokens, usage.outputTokens);

      // Prefer streamed text while retaining the completed response as fallback.
      const responseText = normalizeText(
        streamed.text.length > 0
          ? streamed.text
          : typeof response.output_text === 'string'
            ? response.output_text
            : '',
      );
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const toolCalls = response.output.filter(isFunctionToolCall);
      const resolvedToolCalls = toolCalls.length > 0
        ? toolCalls
        : streamed.toolCalls;
      toolCallCount += resolvedToolCalls.length;
      resolvedToolCalls.forEach((call) => toolsUsed.add(call.name));

      if (resolvedToolCalls.length === 0) {
        const text = normalizeText(textParts.join(' '));
        if (text.length === 0) {
          throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
        }

        const result: LlmResponse = {
          text,
          usage: {
            provider: 'openai',
            model: this.model,
            ...usageAccumulator.snapshot(),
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

      // Replay completed output items, execute functions, and append their outputs.
      input.push(...toResponseInputItems(response.output));
      const results = await executeToolCalls(
        resolvedToolCalls.map(mapToolCall),
        {
          definitions: request.tools ?? [],
          executor: request.toolExecutor,
          seenCalls: seenToolCalls,
        },
      );
      input.push(...results.map(mapToolResult));
    }

    throw new AppError(
      'The maximum number of LLM iterations was exceeded.',
      'LLM_MAX_ITERATIONS_EXCEEDED',
    );
  }

  /**
   * Sends one non-streaming Responses API request.
   * @param input Responses input items.
   * @param instructions Optional system instructions.
   * @param tools OpenAI function tools.
   * @param maxTokens Output-token limit.
   * @returns OpenAI response.
   */
  private async createResponse(
    input: ResponseInput,
    instructions: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<Response> {
    try {
      // Consume one limiter unit immediately before the physical Responses request.
      this.dependencies.limiter?.consume();
      return await this.client.responses.create({
        model: this.model,
        input,
        max_output_tokens: maxTokens ?? this.defaultMaxTokens,
        ...(instructions !== undefined ? { instructions } : {}),
        ...(tools.length > 0 ? { tools } : {}),
      });
    } catch (error) {
      throw createProviderError(error, 'openai', 'request');
    }
  }

  /**
   * Consumes one Responses stream and reconstructs its output items.
   * @param input Responses input items.
   * @param instructions Optional system instructions.
   * @param tools OpenAI function tools.
   * @param maxTokens Output-token limit.
   * @param request Original neutral request.
   * @returns Reconstructed stream result.
   */
  private async consumeStream(
    input: ResponseInput,
    instructions: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
    onChunk: LlmRequest['onChunk'],
  ): Promise<StreamResult> {
    let lastEventType: string | undefined;
    let textDeltaCount = 0;
    let receivedCompletedEvent = false;
    let response: Response | undefined;

    try {
      // Consume one limiter unit immediately before opening the physical stream.
      this.dependencies.limiter?.consume();
      const stream = await this.client.responses.create({
        model: this.model,
        input,
        max_output_tokens: maxTokens ?? this.defaultMaxTokens,
        stream: true,
        ...(instructions !== undefined ? { instructions } : {}),
        ...(tools.length > 0 ? { tools } : {}),
      });
      const callbackPromises: Promise<unknown>[] = [];
      const toolCalls = new Map<number, ResponseFunctionToolCall>();
      let text = '';

      // Reconstruct text, function-call arguments, and the completed response event.
      for await (const event of stream) {
        lastEventType = event.type;

        if (event.type === 'response.output_text.delta') {
          textDeltaCount += 1;
          text += event.delta;
          if (onChunk !== undefined) {
            callbackPromises.push(Promise.resolve(onChunk(event.delta)));
          }
          continue;
        }

        if (event.type === 'response.output_item.added' && isFunctionToolCall(event.item)) {
          toolCalls.set(event.output_index, event.item);
          continue;
        }

        if (event.type === 'response.function_call_arguments.delta') {
          const call = toolCalls.get(event.output_index);
          if (call !== undefined) {
            call.arguments += event.delta;
          }
          continue;
        }

        if (event.type === 'response.output_item.done' && isFunctionToolCall(event.item)) {
          toolCalls.set(event.output_index, event.item);
          continue;
        }

        if (event.type === 'response.completed') {
          receivedCompletedEvent = true;
          response = event.response;
          continue;
        }

        if (event.type === 'error' || event.type === 'response.failed' || event.type === 'response.incomplete') {
          throw new AppError(
            'The LLM provider stream failed.',
            'LLM_STREAM_PROVIDER_ERROR',
          );
        }
      }

      await Promise.all(callbackPromises);

      if (response === undefined || response.status !== 'completed') {
        throw new AppError(
          'The LLM provider stream failed.',
          'LLM_STREAM_PROVIDER_ERROR',
        );
      }

      return {
        response,
        text,
        toolCalls: [...toolCalls.values()],
      };
    } catch (error) {
      // Trace only safe stream metadata; never log prompts, chunks, credentials, or payloads.
      /* console.error('[OpenAI streaming trace]', {
        errorCode: error instanceof AppError ? error.code : 'LLM_STREAM_PROVIDER_ERROR',
        lastEventType,
        textDeltaCount,
        receivedCompletedEvent,
        responseStatus: response?.status,
      }); */

      if (error instanceof AppError) {
        throw error;
      }

      throw createProviderError(error, 'openai', 'stream');
    }
  }

  /**
   * Selects the output-token limit for a direct or tool iteration.
   * @param request Neutral request containing optional limits.
   * @param hasTools Whether tools are available.
   * @returns Output-token limit.
   */
  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultMaxTokens;
    }

    return request.maxTokens ?? this.defaultMaxTokens;
  }
}

/** Contains one consumed Responses stream and its reconstructed calls. */
interface StreamResult {
  response: Response;
  text: string;
  toolCalls: ResponseFunctionToolCall[];
}

/**
 * Normalizes OpenAI text for the neutral response contract.
 * @param text Provider text to normalize.
 * @returns Trimmed text with collapsed whitespace.
 */
function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Validates the safe Responses fields consumed by the adapter.
 * @param response OpenAI response to validate.
 * @param requireOutputText Whether the completed response must include output_text.
 */
function validateResponse(response: Response, requireOutputText = true): void {
  if (response.status !== undefined && response.status !== 'completed') {
    /* console.error('[OpenAI streaming trace]', {
      stage: 'validateResponse',
      reason: 'incomplete_status',
      responseStatus: response.status,
      outputIsArray: Array.isArray(response.output),
      outputTextType: typeof response.output_text,
    }); */
    throw new AppError(
      'The LLM provider returned an incomplete response.',
      'LLM_PROVIDER_ERROR',
    );
  }

  if (
    !Array.isArray(response.output) ||
    (requireOutputText && typeof response.output_text !== 'string')
  ) {
    /* console.error('[OpenAI streaming trace]', {
      stage: 'validateResponse',
      reason: 'invalid_shape',
      responseStatus: response.status,
      outputIsArray: Array.isArray(response.output),
      outputTextType: typeof response.output_text,
    }); */
    throw new AppError(
      'The LLM provider returned an invalid response.',
      'LLM_INVALID_RESPONSE',
    );
  }
}

/**
 * Converts OpenAI response usage into neutral token counters.
 * @param response OpenAI response containing usage metadata.
 * @returns Neutral input and output token counts.
 */
function normalizeUsage(response: Response): {
  inputTokens: number;
  outputTokens: number;
} {
  const usage = response.usage;
  if (usage === undefined || usage === null) {
    return { inputTokens: 0, outputTokens: 0 };
  }

  if (!isNonNegativeInteger(usage.input_tokens) || !isNonNegativeInteger(usage.output_tokens)) {
    /* console.error('[OpenAI streaming trace]', {
      stage: 'normalizeUsage',
      reason: 'invalid_usage_shape',
      inputTokensType: typeof usage.input_tokens,
      outputTokensType: typeof usage.output_tokens,
    }); */
    throw new AppError(
      'The LLM provider returned invalid usage metrics.',
      'LLM_INVALID_RESPONSE',
    );
  }

  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
  };
}

/**
 * Validates the input-token count reported by OpenAI embeddings.
 * @param value Provider token count.
 * @returns Non-negative input-token count.
 */
function normalizeEmbeddingUsage(value: unknown): number {
  if (value === undefined) {
    return 0;
  }
  if (isNonNegativeInteger(value)) {
    return value;
  }
  throw new AppError(
    'The embedding provider returned invalid usage metrics.',
    'EMBEDDING_INVALID_RESPONSE',
  );
}

/**
 * Checks whether a value is a valid non-negative integer counter.
 * @param value Candidate counter.
 * @returns True when value is a non-negative integer.
 */
function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * Rejects empty embedding batches and blank input texts.
 * @param texts Texts that will be embedded.
 */
function validateEmbeddingInputs(texts: readonly string[]): void {
  if (texts.length === 0) {
    throw new AppError(
      'At least one text is required for embeddings.',
      'EMBEDDING_INVALID_INPUT',
    );
  }

  if (texts.some((text) => text.trim().length === 0)) {
    throw new AppError(
      'Embedding texts must not be empty.',
      'EMBEDDING_INVALID_INPUT',
    );
  }
}

/**
 * Checks whether a provider embedding contains only numbers.
 * @param value Candidate embedding vector.
 * @returns True when value is a numeric vector.
 */
function isNumberVector(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'number');
}

/**
 * Identifies OpenAI Responses function-call output items.
 * @param item Response output item to inspect.
 * @returns True when the item is a function call.
 */
function isFunctionToolCall(
  item: Response['output'][number],
): item is ResponseFunctionToolCall {
  return item.type === 'function_call';
}
