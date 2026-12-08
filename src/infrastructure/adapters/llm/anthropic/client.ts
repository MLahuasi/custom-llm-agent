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

/** Implements the neutral LLM contract through Anthropic Messages API. */
export class AnthropicClient implements LlmClient {
  /**
   * Creates an Anthropic adapter with injected client and execution policies.
   * @param client Anthropic SDK client.
   * @param model Anthropic model name.
   * @param defaultMaxTokens Default output-token limit.
   * @param dependencies Optional limiter and usage tracker.
   */
  public constructor(
    private readonly client: Anthropic,
    private readonly model: string,
    private readonly defaultMaxTokens = 1024,
    private readonly dependencies: LlmExecutionDependencies = {},
  ) {}

  /**
   * Runs the manual assistant/tool-result loop until a final answer exists.
   * @param request Neutral prompt, history, tools, and execution limits.
   * @returns Normalized Anthropic response and aggregated usage.
   */
  public async ask(request: LlmRequest): Promise<LlmResponse> {
    // Convert the neutral request into Anthropic messages and tool definitions.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    const messages: MessageParam[] = [...mappedMessages.messages];
    // Resolve loop limits before making any provider request.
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
    // Keep response text, tool statistics, and physical-call usage for this execution.
    const usage = new LlmUsageAccumulator();
    let toolCallCount = 0;
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();

    // Repeat provider calls until Anthropic returns text without tool requests.
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const message = await this.createMessage(
        messages,
        mappedMessages.system,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
      );
      // Add this physical request to the logical usage aggregate.
      usage.addRequest(message.usage.input_tokens, message.usage.output_tokens);

      const responseText = extractText(message);
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      const toolCalls = message.content.filter(isToolUseBlock);
      toolCallCount += toolCalls.length;
      toolCalls.forEach((call) => toolsUsed.add(call.name));

      if (toolCalls.length === 0) {
        // Build the final response when Anthropic no longer requests a tool.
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

  /**
   * Streams every iteration and continues the tool loop when required.
   * @param request Neutral prompt, history, tools, limits, and chunk callback.
   * @returns Normalized streamed response and aggregated usage.
   */
  public async stream(request: LlmRequest): Promise<LlmResponse> {
    // Convert the neutral request into Anthropic's streaming message format.
    const mappedMessages = mapMessages(
      request.history,
      request.prompt,
      request.systemPrompt,
    );
    const tools = mapTools(request.tools);
    // Resolve limits before opening the first provider stream.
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
    // Keep callback promises so every consumer receives all streamed text.
    const messages: MessageParam[] = [...mappedMessages.messages];
    const usage = new LlmUsageAccumulator();
    const callbackPromises: Promise<unknown>[] = [];
    const textParts: string[] = [];
    const toolsUsed = new Set<string>();
    const seenToolCalls = new Set<string>();
    let toolCallCount = 0;

    // Repeat streamed calls until Anthropic returns a final text response.
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const message = await this.streamMessage(
        messages,
        mappedMessages.system,
        tools,
        this.maxTokensForIteration(request, tools.length > 0),
        request,
        callbackPromises,
      );
      // Add usage after the provider has completed this streamed iteration.
      usage.addRequest(message.usage.input_tokens, message.usage.output_tokens);

      // Read text and tool requests before deciding whether another iteration is needed.
      const responseText = extractText(message);
      if (responseText.length > 0) {
        textParts.push(responseText);
      }

      // Read the completed response and collect its text and tool requests.
      const toolCalls = message.content.filter(isToolUseBlock);
      toolCallCount += toolCalls.length;
      toolCalls.forEach((call) => toolsUsed.add(call.name));

      if (toolCalls.length === 0) {
        // Wait for callbacks before validating and returning the final response.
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
        // Enforce the global tool-call budget before executing more tools.
        throw new AppError(
          'The maximum number of tool calls was exceeded.',
          'LLM_MAX_TOOL_CALLS_EXCEEDED',
        );
      }

      if (iteration === maxIterations - 1) {
        // Prevent another provider request after reaching the iteration limit.
        throw new AppError(
          'The maximum number of LLM iterations was exceeded.',
          'LLM_MAX_ITERATIONS_EXCEEDED',
        );
      }

      // Replay assistant content before appending safe tool results.
      // Replay the assistant request, execute tools, and send their results back.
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

  /**
   * Consumes one provider stream and waits for its final message.
   * @param messages Provider messages to send.
   * @param system System instruction, when configured.
   * @param tools Provider tool definitions.
   * @param maxTokens Output-token limit for the request.
   * @param request Original neutral request.
   * @param callbackPromises Pending streaming callbacks.
   * @returns Completed provider message.
   */
  private async streamMessage(
    messages: MessageParam[],
    system: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number,
    request: LlmRequest,
    callbackPromises: Promise<unknown>[],
  ): Promise<Message> {
    try {
      // Consume one limiter unit immediately before opening the physical stream.
      this.dependencies.limiter?.consume();
      const stream = this.client.messages.stream({
        model: this.model,
        max_tokens: maxTokens,
        messages,
        ...(system !== undefined ? { system } : {}),
        ...(tools.length > 0 ? { tools } : {}),
      });

      // Forward text deltas while retaining callback promises for completion.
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

  /**
   * Performs one non-streaming physical request after consuming the limiter.
   * @param messages Provider messages to send.
   * @param system System instruction, when configured.
   * @param tools Provider tool definitions.
   * @param maxTokens Output-token limit for the request.
   * @returns Completed provider message.
   */
  private async createMessage(
    messages: MessageParam[],
    system: string | undefined,
    tools: ReturnType<typeof mapTools>,
    maxTokens: number | undefined,
  ): Promise<Message> {
    try {
      // Consume one limiter unit immediately before the physical provider call.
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

  /**
   * Selects the direct or tool-loop output-token limit for one iteration.
   * @param request Neutral request containing optional limits.
   * @param hasTools Whether the iteration exposes tools.
   * @returns Output-token limit for the provider call.
   */
  private maxTokensForIteration(request: LlmRequest, hasTools: boolean): number {
    if (hasTools) {
      return request.maxTokensTools ?? request.maxTokens ?? this.defaultMaxTokens;
    }

    return request.maxTokens ?? this.defaultMaxTokens;
  }
}

/**
 * Extracts text blocks from one Anthropic message.
 * @param message Anthropic message to inspect.
 * @returns Concatenated text content.
 */
function extractText(message: Message): string {
  return message.content.filter(isTextBlock).map((block) => block.text).join('');
}

/**
 * Normalizes provider text for the neutral response contract.
 * @param text Provider text to normalize.
 * @returns Trimmed text with collapsed whitespace.
 */
function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Converts a provider tool input into the neutral argument object.
 * @param input Provider tool input.
 * @returns Object-shaped tool arguments.
 */
function toArguments(input: unknown): Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : input as Record<string, unknown>;
}

/**
 * Identifies Anthropic text content blocks.
 * @param block Content block to inspect.
 * @returns True when the block contains text.
 */
function isTextBlock(
  block: ContentBlock,
): block is Extract<ContentBlock, { type: 'text' }> {
  return block.type === 'text';
}

/**
 * Identifies Anthropic tool-use content blocks.
 * @param block Content block to inspect.
 * @returns True when the block requests a tool.
 */
function isToolUseBlock(
  block: ContentBlock,
): block is Extract<ContentBlock, { type: 'tool_use' }> {
  return block.type === 'tool_use';
}
