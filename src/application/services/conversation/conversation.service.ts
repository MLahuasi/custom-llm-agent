import type {
  LlmMessage,
  LlmResponse,
} from '../../ports/index.js';
import type {
  ConversationExecutor,
  ConversationOptions,
  ConversationStats,
  ConversationTurnOptions,
} from './contracts.js';
import {
  conversationSendInProgressError,
} from '../../../shared/index.js';
import {
  validateConversationOptions,
  validateConversationPrompt,
  validateConversationTurnOptions,
} from './validation.js';

/** Coordinates sequential provider-neutral requests and confirmed history. */
export class ConversationService {
  private readonly options: Readonly<ConversationOptions>;
  private readonly confirmedHistory: LlmMessage[] = [];
  private currentStats: ConversationStats = createInitialConversationStats();
  private sendInProgress = false;

  /** Creates a conversation with fixed request configuration and executor.
   *
   * @param executor Provider-neutral function used to execute each turn.
   * @param options Optional system prompt and LLM limits.
   */
  public constructor(
    private readonly executor: ConversationExecutor,
    options: ConversationOptions = {},
  ) {
    validateConversationOptions(options);
    this.options = Object.freeze({ ...options });
  }

  /** Returns a defensive copy of the confirmed public message history.
   *
   * @returns Messages from completed conversation turns.
   */
  public get history(): readonly LlmMessage[] {
    return this.confirmedHistory.map((message) => ({ ...message }));
  }

  /** Returns a defensive copy of the accumulated conversation statistics.
   *
   * @returns Current usage, tool, and context statistics.
   */
  public get stats(): ConversationStats {
    return {
      ...this.currentStats,
      toolsUsedLastTurn: [...this.currentStats.toolsUsedLastTurn],
    };
  }

  /** Returns the accumulated statistics using the descriptive accessor name.
   *
   * @returns Current usage, tool, and context statistics.
   */
  public get statistics(): ConversationStats {
    return this.stats;
  }

  /** Executes one turn and confirms it in history only after success.
   *
   * @param prompt User question for the current turn.
   * @param turnOptions Optional tools and streaming callback configuration.
   * @returns Normalized response returned by the injected executor.
   */
  public async send(
    prompt: string,
    turnOptions: ConversationTurnOptions = {},
  ): Promise<LlmResponse> {
    validateConversationPrompt(prompt);
    validateConversationTurnOptions(turnOptions);

    if (this.sendInProgress) {
      throw conversationSendInProgressError();
    }

    this.sendInProgress = true;

    try {
      // Build the request from confirmed history without adding the current prompt to it.
      const request = {
        prompt,
        systemPrompt: this.options.systemPrompt,
        history: this.history,
        tools: turnOptions.tools,
        toolExecutor: turnOptions.toolExecutor,
        maxTokens: this.options.maxTokens,
        maxTokensTools: this.options.maxTokensTools,
        maxIterations: this.options.maxIterations,
        maxToolCalls: this.options.maxToolCalls,
        onChunk: turnOptions.onChunk,
      };

      // Leave history untouched when the injected executor rejects.
      const response = await this.executor(request);

      this.confirmedHistory.push(
        { role: 'user', content: prompt },
        { role: 'assistant', content: response.text },
      );
      this.currentStats = {
        turns: this.currentStats.turns + 1,
        providerRequests:
          this.currentStats.providerRequests + response.usage.providerRequests,
        inputTokens: this.currentStats.inputTokens + response.usage.inputTokens,
        outputTokens: this.currentStats.outputTokens + response.usage.outputTokens,
        toolCallsLastTurn: response.toolCallCount,
        toolsUsedLastTurn: [...response.toolsUsed],
        estimatedContextTokens: this.estimateContextTokens(),
      };

      return response;
    } finally {
      this.sendInProgress = false;
    }
  }

  /** Clears confirmed history and all accumulated statistics.
   *
   * @throws AppError when a turn is currently being executed.
   */
  public clear(): void {
    if (this.sendInProgress) {
      throw conversationSendInProgressError();
    }

    this.confirmedHistory.length = 0;
    this.currentStats = createInitialConversationStats();
  }

  /** Estimates context tokens from configured system prompt and history content.
   *
   * @returns Estimated context size using four characters per token.
   */
  private estimateContextTokens(): number {
    const characters =
      (this.options.systemPrompt?.length ?? 0) +
      this.confirmedHistory.reduce(
        (total, message) => total + message.content.length,
        0,
      );

    return Math.ceil(characters / 4);
  }
}

/** Creates an empty statistics value for a new or cleared conversation.
 *
 * @returns Zeroed conversation statistics.
 */
function createInitialConversationStats(): ConversationStats {
  return {
    turns: 0,
    providerRequests: 0,
    inputTokens: 0,
    outputTokens: 0,
    toolCallsLastTurn: 0,
    toolsUsedLastTurn: [],
    estimatedContextTokens: 0,
  };
}
