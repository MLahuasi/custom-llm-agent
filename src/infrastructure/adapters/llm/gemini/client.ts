import { GoogleGenAI } from '@google/genai';
import type { Content, GenerateContentResponse } from '@google/genai';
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

/** Implements Gemini content generation through the neutral LLM contract. */
export class GeminiClient implements LlmClient {
  /**
   * Creates a Gemini adapter with injected client and execution policies.
   * @param client Gemini SDK client.
   * @param model Gemini model name.
   * @param defaultMaxTokens Default output-token limit.
   * @param dependencies Optional limiter and usage tracker.
   */
  public constructor(
    private readonly client: GoogleGenAI,
    private readonly model: string,
    private readonly defaultMaxTokens = 1024,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  /**
   * Executes content generation and iterative function responses.
   * @param request Neutral prompt, history, tools, and limits.
   * @returns Normalized response with accumulated usage.
   */
  public async ask(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation once; contents are extended after each tool round.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);

    // Validate shared limits at the adapter boundary before entering the loop.
    const defaults = getLlmDefaults();
    const maxIterations = normalizeLlmLimit(
      request.maxIterations,
      defaults.maxIterations,
      'maxIterations',
    );
    const maxToolCalls = normalizeLlmLimit(
      request.maxToolCalls,
      defaults.maxToolCalls,
      'maxToolCalls',
    );

    // Keep the complete Gemini conversation so function responses have context.
    const contents = [...mappedMessages.contents];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    // Repeat content requests while Gemini returns function calls.
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      // Send one physical request using the direct or tool-loop token limit.
      const response = await this.generateContent(
        contents,
        mappedMessages.systemInstruction,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
      );
      validateResponse(response);
      usageAccumulator.addRequest(
        normalizeTokenCount(response.usageMetadata?.promptTokenCount, 'promptTokenCount'),
        normalizeTokenCount(response.usageMetadata?.candidatesTokenCount, 'candidatesTokenCount'),
      );

      // Collect model text and normalize function calls before branching.
      const responseText = normalizeText(response.text ?? '');
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const functionCalls = response.functionCalls ?? [];
      const mappedCalls = deduplicateToolCalls(mapToolCalls(functionCalls));
      toolCallCount += mappedCalls.length;
      mappedCalls.forEach((call) => toolsUsed.add(call.name));

      if (mappedCalls.length === 0) {
        // Finish only when Gemini returned no function calls for execution.
        const text = normalizeText(textParts.join(' '));
        if (text.length === 0) {
          throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
        }

        const result: LlmResponse = {
          text,
          usage: {
            provider: 'gemini',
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

      // Replay model content, execute functions, and append their responses.
      contents.push(modelContent(response, functionCalls));
      const results = await executeToolCalls(
        mappedCalls,
        {
          definitions: request.tools ?? [],
          executor: request.toolExecutor,
          seenCalls: seenToolCalls,
        },
      );
      contents.push({ role: 'user', parts: results.map(mapToolResult) });
    }

    throw new AppError(
      'The maximum number of LLM iterations was exceeded.',
      'LLM_MAX_ITERATIONS_EXCEEDED',
    );
  }

  /**
   * Streams Gemini content while preserving model Content between iterations.
   * @param request Neutral prompt, history, tools, limits, and callback.
   * @returns Normalized streamed response with accumulated usage.
   */
  public async stream(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation before opening the first Gemini stream.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const defaults = getLlmDefaults();
    const maxIterations = normalizeLlmLimit(
      request.maxIterations,
      defaults.maxIterations,
      'maxIterations',
    );
    const maxToolCalls = normalizeLlmLimit(
      request.maxToolCalls,
      defaults.maxToolCalls,
      'maxToolCalls',
    );

    let streamChunkCount = 0;
    let textChunkCount = 0;
    let lastChunkTextType: string | undefined;
    let lastChunkHasUsage = false;
    let lastChunkHasCandidates = false;

    try {
      // Preserve model and function-response contents across stream iterations.
      const contents = [...mappedMessages.contents];
      const textParts: string[] = [];
      const toolsUsed = new Set<string>();
      const seenToolCalls = new Set<string>();
      const usageAccumulator = new LlmUsageAccumulator();
      let toolCallCount = 0;

      // Repeat streams while function calls remain unresolved.
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        // Open one physical stream for the current conversation state.
        const stream = await this.generateContentStream(
          contents,
          mappedMessages.systemInstruction,
          tools,
          this.maxTokensForIteration(request, tools.length > 0),
        );
        const callbackPromises: Promise<unknown>[] = [];
        const functionCalls = new Map<string, NonNullable<GenerateContentResponse['functionCalls']>[number]>();
        const modelParts: NonNullable<Content['parts']> = [];
        let inputTokens = 0;
        let outputTokens = 0;

        // Reconstruct text, function calls, model parts, and usage from each chunk.
        for await (const chunk of stream) {
          streamChunkCount += 1;
          lastChunkTextType = typeof chunk.text;
          lastChunkHasUsage = chunk.usageMetadata !== undefined;
          lastChunkHasCandidates = chunk.candidates !== undefined;
          validateResponse(chunk);
          const text = chunk.text ?? '';
          if (text.length > 0) {
            textChunkCount += 1;
            textParts.push(text);
            if (request.onChunk !== undefined) {
              callbackPromises.push(Promise.resolve(request.onChunk(text)));
            }
          }

          if (chunk.functionCalls !== undefined) {
            for (const functionCall of chunk.functionCalls) {
              const key = functionCall.id ?? `${functionCall.name ?? 'unknown'}:${functionCalls.size}`;
              functionCalls.set(key, functionCall);
            }
          }

          const chunkParts = chunk.candidates?.[0]?.content?.parts;
          if (chunkParts !== undefined) {
            modelParts.push(...chunkParts);
          }

          if (chunk.usageMetadata?.promptTokenCount !== undefined) {
            inputTokens = normalizeTokenCount(
              chunk.usageMetadata.promptTokenCount,
              'promptTokenCount',
            );
          }
          if (chunk.usageMetadata?.candidatesTokenCount !== undefined) {
            outputTokens = normalizeTokenCount(
              chunk.usageMetadata.candidatesTokenCount,
              'candidatesTokenCount',
            );
          }
        }

        // Ensure all consumer callbacks finish before evaluating the iteration.
        await Promise.all(callbackPromises);
        usageAccumulator.addRequest(inputTokens, outputTokens);
        const contentFunctionCalls = modelParts.flatMap((part) =>
          part.functionCall === undefined ? [] : [part.functionCall],
        );
        const streamedFunctionCalls = [
          ...functionCalls.values(),
          ...contentFunctionCalls,
        ];
        const mappedCalls = mapToolCalls(streamedFunctionCalls);
        const uniqueMappedCalls = deduplicateToolCalls(mappedCalls);
        toolCallCount += uniqueMappedCalls.length;
        uniqueMappedCalls.forEach((call) => toolsUsed.add(call.name));

        if (uniqueMappedCalls.length === 0) {
          const text = normalizeText(textParts.join(''));
          if (text.length === 0) {
            throw new AppError('The LLM returned an empty response.', 'LLM_EMPTY_RESPONSE');
          }

          const result: LlmResponse = {
            text,
            usage: {
              provider: 'gemini',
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

        // Replay model parts, execute functions, and append function responses.
        contents.push({
          role: 'model',
          parts: modelParts.length > 0
            ? modelParts
            : streamedFunctionCalls.map((functionCall) => ({ functionCall })),
        });
        const results = await executeToolCalls(
          uniqueMappedCalls,
          {
            definitions: request.tools ?? [],
            executor: request.toolExecutor,
            seenCalls: seenToolCalls,
          },
        );
        contents.push({ role: 'user', parts: results.map(mapToolResult) });
      }

      throw new AppError(
        'The maximum number of LLM iterations was exceeded.',
        'LLM_MAX_ITERATIONS_EXCEEDED',
      );
    } catch (error) {
      // Trace only response shape metadata; never log prompts, chunks, credentials, or payloads.
      /* console.error('[Gemini streaming trace]', {
        errorCode: error instanceof AppError ? error.code : 'LLM_STREAM_PROVIDER_ERROR',
        streamChunkCount,
        textChunkCount,
        lastChunkTextType,
        lastChunkHasUsage,
        lastChunkHasCandidates,
      }); */
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        'The LLM provider stream failed.',
        'LLM_STREAM_PROVIDER_ERROR',
      );
    }
  }

  /**
   * Sends one non-streaming Gemini request after consuming the limiter.
   * @param contents Gemini conversation contents.
   * @param systemInstruction Optional system instruction.
   * @param tools Gemini function declarations.
   * @param maxTokens Output-token limit.
   * @returns Gemini response.
   */
  private async generateContent(
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
    systemInstruction: Content | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<GenerateContentResponse> {
    try {
      this.dependencies.limiter?.consume();
      return await this.client.models.generateContent({
        model: this.model,
        contents,
        config: {
          ...(systemInstruction !== undefined ? { systemInstruction } : {}),
          ...(maxTokens !== undefined
            ? { maxOutputTokens: maxTokens }
            : { maxOutputTokens: this.defaultMaxTokens }),
          ...(tools.length > 0 ? { tools: [{ functionDeclarations: tools }] } : {}),
        },
      });
    } catch (error) {
      throw createProviderError(error, 'gemini', 'request');
    }
  }

  /**
   * Opens one Gemini stream after consuming the limiter.
   * @param contents Gemini conversation contents.
   * @param systemInstruction Optional system instruction.
   * @param tools Gemini function declarations.
   * @param maxTokens Output-token limit.
   * @returns Gemini response stream.
   */
  private async generateContentStream(
    contents: Parameters<GoogleGenAI['models']['generateContentStream']>[0]['contents'],
    systemInstruction: Content | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    try {
      this.dependencies.limiter?.consume();
      return await this.client.models.generateContentStream({
        model: this.model,
        contents,
        config: {
          ...(systemInstruction !== undefined ? { systemInstruction } : {}),
          ...(maxTokens !== undefined
            ? { maxOutputTokens: maxTokens }
            : { maxOutputTokens: this.defaultMaxTokens }),
          ...(tools.length > 0 ? { tools: [{ functionDeclarations: tools }] } : {}),
        },
      });
    } catch (error) {
      // Trace stream-opening failures without exposing provider details or credentials.
      /* console.error('[Gemini streaming trace]', {
        stage: 'open_stream',
        errorType: error instanceof Error ? error.constructor.name : typeof error,
        errorName: error instanceof Error ? error.name : undefined,
        status: readProviderStatus(error),
      }); */
      throw createProviderError(error, 'gemini', 'stream');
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

/**
 * Preserves Gemini model content for the next function-response request.
 * @param response Gemini response containing model content.
 * @param functionCalls Function calls extracted from the response.
 * @returns Gemini model content for conversation replay.
 */
function modelContent(
  response: GenerateContentResponse,
  functionCalls: NonNullable<GenerateContentResponse['functionCalls']>,
): Content {
  const responseContent = response.candidates?.[0]?.content;
  if (responseContent?.parts !== undefined && responseContent.parts.length > 0) {
    return { role: 'model', parts: responseContent.parts };
  }

  return {
    role: 'model',
    parts: functionCalls.map((functionCall) => ({ functionCall })),
  };
}

/**
 * Validates the safe subset of a Gemini response used by the adapter.
 * @param response Gemini response to validate.
 */
function validateResponse(response: GenerateContentResponse): void {
  if (response === null || typeof response !== 'object') {
    throw new AppError(
      'The LLM provider returned an invalid response.',
      'LLM_INVALID_RESPONSE',
    );
  }

  if (response.text !== undefined && typeof response.text !== 'string') {
    throw new AppError(
      'The LLM provider returned invalid response text.',
      'LLM_INVALID_RESPONSE',
    );
  }

  if (response.functionCalls !== undefined && !Array.isArray(response.functionCalls)) {
    throw new AppError(
      'The LLM provider returned invalid function calls.',
      'LLM_INVALID_RESPONSE',
    );
  }

  const usage = response.usageMetadata;
  if (usage !== undefined && (usage === null || typeof usage !== 'object')) {
    throw new AppError(
      'The LLM provider returned invalid usage metadata.',
      'LLM_INVALID_RESPONSE',
    );
  }

  normalizeTokenCount(usage?.promptTokenCount, 'promptTokenCount');
  normalizeTokenCount(usage?.candidatesTokenCount, 'candidatesTokenCount');
}

/**
 * Validates and normalizes one Gemini token counter.
 * @param value Counter reported by Gemini.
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
 * Normalizes Gemini text for the neutral response contract.
 * @param text Provider text to normalize.
 * @returns Trimmed text with collapsed whitespace.
 */
function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Reads the HTTP status exposed by provider SDK errors without logging the error payload.
 * @param error Unknown provider error.
 * @returns HTTP status when the provider exposes one.
 */
function readProviderStatus(error: unknown): number | undefined {
  if (
    error !== null
    && typeof error === 'object'
    && 'status' in error
    && typeof error.status === 'number'
  ) {
    return error.status;
  }

  return undefined;
}

/**
 * Removes repeated Gemini calls while preserving first-seen order.
 * @param calls Function calls to deduplicate.
 * @returns Calls with duplicate identifiers removed.
 */
function deduplicateToolCalls<T extends { id: string; name: string }>(calls: readonly T[]): T[] {
  const unique = new Map<string, T>();
  for (const call of calls) {
    unique.set(call.id || call.name, call);
  }

  return [...unique.values()];
}
