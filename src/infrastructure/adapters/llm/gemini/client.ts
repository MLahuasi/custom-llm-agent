import { GoogleGenAI } from '@google/genai';
import type { Content, GenerateContentResponse } from '@google/genai';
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

export class GeminiClient implements LlmClient {
  public constructor(
    private readonly client: GoogleGenAI,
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

    const contents = [...mappedMessages.contents];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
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

      const responseText = normalizeText(response.text ?? '');
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const functionCalls = response.functionCalls ?? [];
      const mappedCalls = deduplicateToolCalls(mapToolCalls(functionCalls));
      toolCallCount += mappedCalls.length;
      mappedCalls.forEach((call) => toolsUsed.add(call.name));

      if (mappedCalls.length === 0) {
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

  public async stream(request: LlmRequest): Promise<LlmResponse> {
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

    try {
      const contents = [...mappedMessages.contents];
      const textParts: string[] = [];
      const toolsUsed = new Set<string>();
      const seenToolCalls = new Set<string>();
      const usageAccumulator = new LlmUsageAccumulator();
      let toolCallCount = 0;

      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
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

        for await (const chunk of stream) {
          validateResponse(chunk);
          const text = chunk.text ?? '';
          if (text.length > 0) {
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
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        'The LLM provider stream failed.',
        'LLM_STREAM_PROVIDER_ERROR',
      );
    }
  }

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
    } catch {
      throw new AppError(
        'The LLM provider request failed.',
        PROVIDER_ERROR_CODE,
      );
    }
  }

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
    } catch {
      throw new AppError(
        'The LLM provider stream failed.',
        'LLM_STREAM_PROVIDER_ERROR',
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

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function deduplicateToolCalls<T extends { id: string; name: string }>(calls: readonly T[]): T[] {
  const unique = new Map<string, T>();
  for (const call of calls) {
    unique.set(call.id || call.name, call);
  }

  return [...unique.values()];
}
