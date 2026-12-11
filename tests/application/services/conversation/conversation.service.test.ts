import { describe, expect, it, vi } from 'vitest';
import type {
  ConversationExecutor,
  ConversationOptions,
  ConversationTurnOptions,
} from '../../../../src/application/services/conversation/contracts.js';
import { ConversationService } from '../../../../src/application/services/conversation/conversation.service.js';
import { CONVERSATION_ERROR_CODES } from '../../../../src/application/services/conversation/errors.js';
import type { LlmResponse } from '../../../../src/application/ports/llm/contracts.js';
import { AppError } from '../../../../src/shared/index.js';

/** Creates a normalized response for conversation tests. */
function response(overrides: Partial<LlmResponse> = {}): LlmResponse {
  return {
    text: 'response',
    usage: {
      provider: 'test-provider',
      model: 'test-model',
      providerRequests: 1,
      inputTokens: 3,
      outputTokens: 2,
    },
    toolsUsed: [],
    toolCallCount: 0,
    ...overrides,
  };
}

/** Asserts that a rejected operation exposes the expected application code. */
async function expectErrorCode(
  operation: Promise<unknown>,
  code: string,
): Promise<void> {
  await expect(operation).rejects.toMatchObject({
    code,
  });
}

describe('ConversationService', () => {
  it('sends requests with confirmed history and preserves the response', async () => {
    const executor = vi
      .fn<ConversationExecutor>()
      .mockResolvedValueOnce(response({ text: 'first answer' }))
      .mockResolvedValueOnce(response({ text: 'second answer' }));
    const service = new ConversationService(executor, {
      systemPrompt: 'Be concise',
      maxTokens: 50,
    });

    const first = await service.send('first question');
    const second = await service.send('second question');

    expect(first.text).toBe('first answer');
    expect(executor).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        prompt: 'first question',
        systemPrompt: 'Be concise',
        history: [],
        maxTokens: 50,
      }),
    );
    expect(executor).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        prompt: 'second question',
        history: [
          { role: 'user', content: 'first question' },
          { role: 'assistant', content: 'first answer' },
        ],
      }),
    );
    expect(second.text).toBe('second answer');
    expect(service.history).toEqual([
      { role: 'user', content: 'first question' },
      { role: 'assistant', content: 'first answer' },
      { role: 'user', content: 'second question' },
      { role: 'assistant', content: 'second answer' },
    ]);
  });

  it('rejects empty prompts and invalid limits without invoking the executor', async () => {
    const executor = vi.fn<ConversationExecutor>();
    const service = new ConversationService(executor);

    await expectErrorCode(
      service.send('   '),
      CONVERSATION_ERROR_CODES.emptyPrompt,
    );
    expect(executor).not.toHaveBeenCalled();

    expect(() =>
      new ConversationService(executor, { maxIterations: 0 }),
    ).toThrowError(
      expect.objectContaining({
        code: CONVERSATION_ERROR_CODES.invalidConfiguration,
      }),
    );
  });

  it('requires tools and their executor to be configured together', async () => {
    const executor = vi.fn<ConversationExecutor>().mockResolvedValue(response());
    const service = new ConversationService(executor);
    const tools = [{ name: 'lookup', inputSchema: {} }];

    await expectErrorCode(
      service.send('question', { tools }),
      CONVERSATION_ERROR_CODES.invalidToolConfiguration,
    );
    expect(executor).not.toHaveBeenCalled();
  });

  it('propagates tools and onChunk to the executor request', async () => {
    const executor = vi.fn<ConversationExecutor>().mockResolvedValue(response());
    const service = new ConversationService(executor);
    const turnOptions: ConversationTurnOptions = {
      tools: [{ name: 'lookup', description: 'Find data', inputSchema: {} }],
      toolExecutor: { execute: vi.fn(async () => 'tool result') },
      onChunk: async () => undefined,
    };

    await service.send('question', turnOptions);

    expect(executor).toHaveBeenCalledWith(
      expect.objectContaining(turnOptions),
    );
  });

  it('does not confirm history or statistics when the executor fails', async () => {
    const executor = vi
      .fn<ConversationExecutor>()
      .mockRejectedValueOnce(new Error('provider failure'))
      .mockResolvedValueOnce(response());
    const service = new ConversationService(executor);

    await expect(service.send('failed question')).rejects.toThrow(
      'provider failure',
    );
    expect(service.history).toEqual([]);
    expect(service.stats).toMatchObject({
      turns: 0,
      providerRequests: 0,
    });

    await service.send('successful question');
    expect(service.stats.turns).toBe(1);
  });

  it('rejects concurrent sends and clear while a turn is pending', async () => {
    let resolvePending: (value: LlmResponse) => void = () => undefined;
    const pending = new Promise<LlmResponse>((resolve) => {
      resolvePending = resolve;
    });
    const executor = vi.fn<ConversationExecutor>().mockReturnValue(pending);
    const service = new ConversationService(executor);
    const first = service.send('first question');

    await expectErrorCode(
      service.send('second question'),
      CONVERSATION_ERROR_CODES.sendInProgress,
    );
    expect(() => service.clear()).toThrowError(
      expect.objectContaining({
        code: CONVERSATION_ERROR_CODES.sendInProgress,
      }),
    );

    resolvePending(response());
    await first;
  });

  it('accumulates usage, estimates context, and clears all state', async () => {
    const executor = vi
      .fn<ConversationExecutor>()
      .mockResolvedValueOnce(
        response({
          toolsUsed: ['lookup'],
          toolCallCount: 2,
          usage: {
            provider: 'test-provider',
            model: 'test-model',
            providerRequests: 2,
            inputTokens: 7,
            outputTokens: 4,
          },
        }),
      )
      .mockResolvedValueOnce(response({ text: 'answer two' }));
    const options: ConversationOptions = { systemPrompt: 'system' };
    const service = new ConversationService(executor, options);

    await service.send('question');
    expect(service.stats).toEqual({
      turns: 1,
      providerRequests: 2,
      inputTokens: 7,
      outputTokens: 4,
      toolCallsLastTurn: 2,
      toolsUsedLastTurn: ['lookup'],
      estimatedContextTokens: Math.ceil('systemquestionresponse'.length / 4),
    });

    await service.send('next');
    expect(service.stats.turns).toBe(2);
    expect(service.stats.toolsUsedLastTurn).toEqual([]);

    const exposedStats = service.stats;
    exposedStats.toolsUsedLastTurn.push('mutated');
    expect(service.stats.toolsUsedLastTurn).toEqual([]);

    service.clear();
    expect(service.history).toEqual([]);
    expect(service.stats).toEqual({
      turns: 0,
      providerRequests: 0,
      inputTokens: 0,
      outputTokens: 0,
      toolCallsLastTurn: 0,
      toolsUsedLastTurn: [],
      estimatedContextTokens: 0,
    });
  });

  it('uses application errors for validation failures', () => {
    const executor = vi.fn<ConversationExecutor>();

    expect(() =>
      new ConversationService(executor, { maxTokens: Number.NaN }),
    ).toThrow(AppError);
  });
});
