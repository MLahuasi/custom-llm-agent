import type {
  LlmMessage,
  LlmResponse,
} from '../../ports/index.js';
import type {
  ConversationExecutor,
  ConversationOptions,
  ConversationTurnOptions,
} from './contracts.js';
import {
  conversationSendInProgressError,
} from './errors.js';
import {
  validateConversationOptions,
  validateConversationPrompt,
  validateConversationTurnOptions,
} from './validation.js';

/** Coordinates sequential provider-neutral requests and confirmed history. */
export class ConversationService {
  private readonly options: Readonly<ConversationOptions>;
  private readonly confirmedHistory: LlmMessage[] = [];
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

      return response;
    } finally {
      this.sendInProgress = false;
    }
  }
}
