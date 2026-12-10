import { describe, expect, it, vi } from 'vitest';
import type {
  GuardrailResult,
  GuardrailsService,
  LlmClient,
  LlmClientFactory,
  LlmResponse,
  SystemPromptInteractionPort,
} from '../../../../src/application/index.js';
import {
  CODE_REVIEWER_PROMPT,
  CODIGO_CON_PROBLEMAS,
  SystemPromptUseCase,
} from '../../../../src/application/use-cases/system-prompt/index.js';

const selection = { provider: 'openai', model: 'gpt-test' };
const reviewPrompt =
  `Revisa este código:\n` +
  `\`\`\`javascript\n${CODIGO_CON_PROBLEMAS}\`\`\``;

/** Creates a normalized response for the use case tests. */
function createResponse(): LlmResponse {
  return {
    text: 'La consulta concatena directamente el identificador recibido.',
    usage: {
      provider: selection.provider,
      model: selection.model,
      providerRequests: 1,
      inputTokens: 32,
      outputTokens: 18,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates a client double with the required neutral client contract. */
function createClient(response: LlmResponse): LlmClient {
  return {
    ask: vi.fn().mockResolvedValue(response),
    stream: vi.fn(),
  };
}

/** Creates an interaction double for one System Prompt execution. */
function createInteraction(): SystemPromptInteractionPort {
  return {
    selectLlm: vi.fn().mockResolvedValue(selection),
  };
}

describe('SystemPromptUseCase', () => {
  it('returns cancelled without validating or creating a client', async () => {
    const interaction: SystemPromptInteractionPort = {
      selectLlm: vi.fn().mockResolvedValue(null),
    };
    const guardrails = { checkInput: vi.fn() } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    const result = await new SystemPromptUseCase(guardrails, factory).execute(
      interaction,
    );

    expect(result).toEqual({ status: 'cancelled' });
    expect(guardrails.checkInput).not.toHaveBeenCalled();
    expect(factory.create).not.toHaveBeenCalled();
  });

  it('returns the guardrail result without creating a client when rejected', async () => {
    const interaction = createInteraction();
    const guardrail: GuardrailResult = {
      safe: false,
      sanitized: reviewPrompt,
      code: 'PROMPT_INJECTION_DETECTED',
      patternId: 'en.ignore-instructions',
      reason: 'Prompt rejected.',
    };
    const guardrails = {
      checkInput: vi.fn().mockReturnValue(guardrail),
    } as unknown as GuardrailsService;
    const factory = { create: vi.fn() } as unknown as LlmClientFactory;

    const result = await new SystemPromptUseCase(guardrails, factory).execute(
      interaction,
    );

    expect(result).toEqual({ status: 'rejected', guardrail });
    expect(guardrails.checkInput).toHaveBeenCalledWith(reviewPrompt);
    expect(factory.create).not.toHaveBeenCalled();
  });

  it('validates before creating the client and asks once with the system prompt', async () => {
    const interaction = createInteraction();
    const response = createResponse();
    const client = createClient(response);
    const guardrails = {
      checkInput: vi.fn().mockReturnValue({
        safe: true,
        sanitized: 'prompt sanitizado',
      }),
    } as unknown as GuardrailsService;
    const factory = {
      create: vi.fn().mockReturnValue(client),
    } as unknown as LlmClientFactory;

    const result = await new SystemPromptUseCase(guardrails, factory).execute(
      interaction,
    );

    expect(result).toEqual({
      status: 'completed',
      problematicCode: CODIGO_CON_PROBLEMAS,
      response,
    });
    expect(guardrails.checkInput).toHaveBeenCalledWith(reviewPrompt);
    expect(factory.create).toHaveBeenCalledWith(selection);
    expect(
      guardrails.checkInput.mock.invocationCallOrder[0],
    ).toBeLessThan(factory.create.mock.invocationCallOrder[0]);
    expect(client.ask).toHaveBeenCalledTimes(1);
    expect(client.ask).toHaveBeenCalledWith({
      prompt: 'prompt sanitizado',
      systemPrompt: CODE_REVIEWER_PROMPT,
    });
  });
});
