import Groq from 'groq-sdk';
import type {
  ChatCompletion,
  ChatCompletionMessageToolCall,
  ChatCompletionMessageParam,
} from 'groq-sdk/resources/chat/completions.js';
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

/** Implements Groq Chat Completions through the neutral LLM contract. */
export class GroqClient implements LlmClient {
  /**
   * Creates a Groq adapter with injected client and execution policies.
   * @param client Groq SDK client.
   * @param model Groq model name.
   * @param defaultMaxTokens Default output-token limit.
   * @param dependencies Optional limiter and usage tracker.
   */
  public constructor(
    private readonly client: Groq,
    private readonly model: string,
    private readonly defaultMaxTokens = 1024,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  /**
   * Executes chat completions and iterative tool calls.
   * @param request Neutral prompt, history, tools, and limits.
   * @returns Normalized response with aggregated usage.
   */
  public async ask(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation before entering the Groq tool loop.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const messages: ChatCompletionMessageParam[] = [...mappedMessages.messages];
    normalizeOptionalLimit(request.maxTokens, 'maxTokens');
    normalizeOptionalLimit(request.maxTokensTools, 'maxTokensTools');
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
    // Accumulate text, tool names, deduplication state, and physical-call usage.
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    try {
      // Repeat completions while the model requests more tool results.
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        // Send one physical completion using the limit for this iteration.
        const response = await this.createCompletion(
          messages,
          tools,
          this.maxTokensForIteration(request, tools.length > 0),
        );
        validateCompletion(response);
        const usage = normalizeUsage(response.usage);
        usageAccumulator.addRequest(usage.inputTokens, usage.outputTokens);

        const choice = response.choices[0];
        if (choice === undefined) {
          throw new AppError(
            'The LLM provider returned an invalid response.',
            'LLM_INVALID_RESPONSE',
          );
        }

        // Read assistant text and convert provider tool calls to neutral calls.
        const responseText = choice.message.content ?? '';
        if (responseText.length > 0) {
          textParts.push(responseText);
        }

        const toolCalls = choice.message.tool_calls ?? [];
        const mappedCalls = mapToolCalls(toolCalls);
        toolCallCount += mappedCalls.length;
        mappedCalls.forEach((call) => toolsUsed.add(call.name));

        if (mappedCalls.length === 0) {
          // Finish when the assistant returned no further tool calls.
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

        // Replay the assistant call, execute tools, and append tool messages.
        messages.push({
          role: 'assistant',
          content: choice.message.content,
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

      throw new AppError(
        'The LLM provider request failed.',
        PROVIDER_ERROR_CODE,
      );
    }
  }

  /**
   * Streams text and reconstructs fragmented tool calls.
   * @param request Neutral prompt, history, tools, limits, and callback.
   * @returns Normalized streamed response with aggregated usage.
   */
  public async stream(request: LlmRequest): Promise<LlmResponse> {
    // Map the neutral conversation before opening the first Groq stream.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const messages: ChatCompletionMessageParam[] = [...mappedMessages.messages];
    normalizeOptionalLimit(request.maxTokens, 'maxTokens');
    normalizeOptionalLimit(request.maxTokensTools, 'maxTokensTools');
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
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
    const usageAccumulator = new LlmUsageAccumulator();
    let toolCallCount = 0;

    try {
      // Repeat streams while fragmented tool calls require another completion.
      for (let iteration = 0; iteration < maxIterations; iteration += 1) {
        // Consume one physical stream and reconstruct fragmented tool calls.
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

        // Convert reconstructed calls and update usage and tool statistics.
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
          content: streamed.text.length > 0 ? streamed.text : null,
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

      throw new AppError(
        'The LLM provider stream failed.',
        'LLM_STREAM_PROVIDER_ERROR',
      );
    }
  }

  /**
   * Sends one non-streaming Groq completion after consuming the limiter.
   * @param messages Groq chat messages.
   * @param tools Groq function tools.
   * @param maxTokens Output-token limit.
   * @returns Groq chat completion.
   */
  private async createCompletion(
    messages: ChatCompletionMessageParam[],
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<ChatCompletion> {
    try {
      // Consume one limiter unit immediately before the physical completion call.
      this.dependencies.limiter?.consume();
      return await this.client.chat.completions.create({
        model: this.model,
        messages,
        max_completion_tokens: maxTokens ?? this.defaultMaxTokens,
        ...(tools.length > 0 ? { tools } : {}),
      });
    } catch {
      throw new AppError(
        'The LLM provider request failed.',
        PROVIDER_ERROR_CODE,
      );
    }
  }

  /**
   * Consumes one Groq stream and reconstructs tool-call fragments.
   * @param messages Groq chat messages.
   * @param tools Groq function tools.
   * @param maxTokens Output-token limit.
   * @param request Original neutral request.
   * @returns Reconstructed stream result.
   */
  private async consumeStream(
    messages: ChatCompletionMessageParam[],
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
    onChunk: LlmRequest['onChunk'],
  ): Promise<StreamResult> {
    const callbackPromises: Promise<unknown>[] = [];
    const textParts: string[] = [];
    const toolCalls = new Map<number, ToolCallAccumulator>();
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      // Consume one limiter unit immediately before opening the physical stream.
      this.dependencies.limiter?.consume();
      const stream = await this.client.chat.completions.create({
        model: this.model,
        messages,
        max_completion_tokens: maxTokens ?? this.defaultMaxTokens,
        stream: true,
        ...(tools.length > 0 ? { tools } : {}),
      });

      // Reconstruct text, fragmented tool arguments, and the latest usage metadata.
      for await (const chunk of stream) {
        const choice = chunk.choices[0];
        if (choice === undefined) {
          continue;
        }

        const text = choice.delta.content ?? '';
        if (text.length > 0) {
          textParts.push(text);
          if (onChunk !== undefined) {
            callbackPromises.push(Promise.resolve(onChunk(text)));
          }
        }

        for (const toolCall of choice.delta.tool_calls ?? []) {
          const current = toolCalls.get(toolCall.index) ?? { arguments: '' };
          toolCalls.set(toolCall.index, {
            ...current,
            ...(toolCall.id !== undefined ? { id: toolCall.id } : {}),
            ...(toolCall.function?.name !== undefined
              ? { name: toolCall.function.name }
              : {}),
            arguments: `${current.arguments}${toolCall.function?.arguments ?? ''}`,
          });
        }

        const usage = readUsage(chunk);
        if (usage !== undefined) {
          inputTokens = usage.inputTokens;
          outputTokens = usage.outputTokens;
        }
      }

      await Promise.all(callbackPromises);

      return {
        text: textParts.join(''),
        toolCalls: [...toolCalls.entries()]
          .sort(([left], [right]) => left - right)
          .map(([, call]) => completeToolCall(call)),
        inputTokens,
        outputTokens,
      };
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

  /**
   * Selects the completion-token limit for a direct or tool iteration.
   * @param request Neutral request containing optional limits.
   * @param hasTools Whether tools are available.
   * @returns Completion-token limit.
   */
  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultMaxTokens;
    }

    return request.maxTokens ?? this.defaultMaxTokens;
  }
}

/**
 * Builds and validates one normalized Groq response.
 * @param response Provider completion to normalize.
 * @param usage Accumulated usage for the logical execution.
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
      provider: 'groq',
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
 * Normalizes Groq text for the neutral response contract.
 * @param text Provider text to normalize.
 * @returns Trimmed text with collapsed whitespace.
 */
function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Validates a reconstructed Groq tool call before mapping it.
 * @param call Reconstructed tool call.
 * @returns Validated tool-call accumulator.
 */
function completeToolCall(
  call: ToolCallAccumulator,
): ChatCompletionMessageToolCall {
  if (
    typeof call.id !== 'string'
    || typeof call.name !== 'string'
  ) {
    throw new AppError(
      'The LLM provider returned an incomplete tool call.',
      'LLM_INVALID_RESPONSE',
    );
  }

  return {
    id: call.id,
    type: 'function',
    function: {
      name: call.name,
      arguments: call.arguments,
    },
  };
}

/** Stores fragments belonging to one streamed Groq tool call. */
interface ToolCallAccumulator {
  id?: string;
  name?: string;
  arguments: string;
}

/** Contains one consumed Groq stream and its reconstructed usage. */
interface StreamResult {
  text: string;
  toolCalls: ChatCompletionMessageToolCall[];
  inputTokens: number;
  outputTokens: number;
}

/**
 * Reads regular or x_groq streaming usage metadata.
 * @param chunk Streaming chunk that may contain usage.
 * @returns Input and output token counts.
 */
function readUsage(
  chunk: unknown,
): { inputTokens: number; outputTokens: number } | undefined {
  if (chunk === null || typeof chunk !== 'object') {
    return undefined;
  }

  const record = chunk as {
    usage?: unknown;
    x_groq?: { usage?: unknown };
  };
  const usage = record.x_groq?.usage ?? record.usage;
  if (usage === undefined || usage === null) {
    return undefined;
  }
  if (typeof usage !== 'object') {
    throw new AppError(
      'The LLM provider returned invalid usage metadata.',
      'LLM_INVALID_RESPONSE',
    );
  }

  const promptTokens = (usage as { prompt_tokens?: unknown }).prompt_tokens;
  const completionTokens = (usage as { completion_tokens?: unknown }).completion_tokens;

  return {
    inputTokens: normalizeTokenCount(promptTokens, 'prompt_tokens'),
    outputTokens: normalizeTokenCount(completionTokens, 'completion_tokens'),
  };
}

/**
 * Validates the safe completion fields consumed by the adapter.
 * @param response Groq completion to validate.
 */
function validateCompletion(response: ChatCompletion): void {
  if (response === null || typeof response !== 'object' || !Array.isArray(response.choices)) {
    throw new AppError(
      'The LLM provider returned an invalid response.',
      'LLM_INVALID_RESPONSE',
    );
  }

  const choice = response.choices[0];
  if (choice === undefined || choice.message === null || typeof choice.message !== 'object') {
    throw new AppError(
      'The LLM provider returned an invalid response.',
      'LLM_INVALID_RESPONSE',
    );
  }

  const content = choice.message.content;
  if (content !== undefined && content !== null && typeof content !== 'string') {
    throw new AppError(
      'The LLM provider returned invalid response text.',
      'LLM_INVALID_RESPONSE',
    );
  }

  if (choice.message.tool_calls !== undefined && !Array.isArray(choice.message.tool_calls)) {
    throw new AppError(
      'The LLM provider returned invalid tool calls.',
      'LLM_INVALID_RESPONSE',
    );
  }
}

/**
 * Converts Groq completion usage into neutral token counters.
 * @param usage Provider usage metadata.
 * @returns Neutral input and output token counts.
 */
function normalizeUsage(
  usage: ChatCompletion['usage'],
): { inputTokens: number; outputTokens: number } {
  if (usage === undefined || usage === null) {
    return { inputTokens: 0, outputTokens: 0 };
  }

  return {
    inputTokens: normalizeTokenCount(usage.prompt_tokens, 'prompt_tokens'),
    outputTokens: normalizeTokenCount(usage.completion_tokens, 'completion_tokens'),
  };
}

/**
 * Validates and normalizes one Groq token counter.
 * @param value Counter reported by Groq.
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
