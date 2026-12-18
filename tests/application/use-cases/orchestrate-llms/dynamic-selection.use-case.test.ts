import { describe, expect, it, vi } from 'vitest';
import type {
  DynamicSelectionInteractionPort,
  LlmClient,
  LlmClientFactory,
  LlmResponse,
} from '../../../../src/application/index.js';
import { DynamicModelSelectionUseCase } from '../../../../src/application/index.js';
import type { GuardrailsService } from '../../../../src/application/index.js';

const selections = {
  router: { provider: 'router', model: 'router-model' },
  general: { provider: 'general', model: 'general-model' },
  code: { provider: 'code', model: 'code-model' },
  reasoning: { provider: 'reasoning', model: 'reasoning-model' },
};

/** Creates a normalized response for one successful routed call. */
function createResponse(provider: string, text: string): LlmResponse {
  return {
    text,
    usage: {
      provider,
      model: `${provider}-model`,
      providerRequests: 1,
      inputTokens: 7,
      outputTokens: 5,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates an interaction with all model roles and configured session input. */
function createInteraction(
  inputs: Array<string | null>,
): DynamicSelectionInteractionPort {
  const readInput = vi.fn();
  for (const input of inputs) readInput.mockResolvedValueOnce(input);
  const selectModel = vi.fn()
    .mockResolvedValueOnce(selections.router)
    .mockResolvedValueOnce(selections.general)
    .mockResolvedValueOnce(selections.code)
    .mockResolvedValueOnce(selections.reasoning);

  return {
    selectModel,
    readInput,
    showCommands: vi.fn(),
    writeGuardrailRejection: vi.fn(),
    writeNotice: vi.fn(),
    writeRoutedResponse: vi.fn(),
    writeLlmUsage: vi.fn(),
    writeUsage: vi.fn(),
  };
}

/** Creates a guardrail double that approves each prompt unchanged. */
function createGuardrails(): GuardrailsService {
  return {
    checkInput: vi.fn((input: string) => ({ safe: true, sanitized: input })),
  } as unknown as GuardrailsService;
}

/** Creates a provider-neutral client with the configured ask handler. */
function createClient(
  ask: LlmClient['ask'],
): LlmClient {
  return { ask: vi.fn(ask), stream: vi.fn() };
}

describe('DynamicModelSelectionUseCase', () => {
  it.each(['general', 'code', 'reasoning'] as const)(
    'runs only the %s responder for the router category',
    async (category) => {
      const interaction = createInteraction(['consulta del usuario', '/exit']);
      const router = createClient(async () =>
        createResponse('router', JSON.stringify({ task: category })),
      );
      const responders = {
        general: createClient(async () =>
          createResponse('general', 'respuesta general'),
        ),
        code: createClient(async () => createResponse('code', 'respuesta de código')),
        reasoning: createClient(async () =>
          createResponse('reasoning', 'respuesta razonada'),
        ),
      };
      const factory = {
        create: vi.fn((selection: { provider: string }) =>
          selection.provider === 'router'
            ? router
            : responders[selection.provider as keyof typeof responders],
        ),
      } as unknown as LlmClientFactory;

      const result = await new DynamicModelSelectionUseCase(
        createGuardrails(),
        factory,
      ).execute(interaction);

      expect(result).toEqual({ status: 'completed' });
      expect(router.ask).toHaveBeenCalledTimes(1);
      for (const responderCategory of Object.keys(responders) as Array<
        keyof typeof responders
      >) {
        expect(responders[responderCategory].ask).toHaveBeenCalledTimes(
          responderCategory === category ? 1 : 0,
        );
      }
      expect(interaction.writeRoutedResponse).toHaveBeenCalledWith(
        category,
        selections[category],
        expect.objectContaining({ text: expect.any(String) }),
      );
    },
  );

  it('does not execute a responder when router output is invalid JSON', async () => {
    const interaction = createInteraction(['consulta del usuario', '/exit']);
    const router = createClient(async () => createResponse('router', '{invalid'));
    const responders = {
      general: createClient(async () => createResponse('general', '')),
      code: createClient(async () => createResponse('code', '')),
      reasoning: createClient(async () => createResponse('reasoning', '')),
    };
    const factory = {
      create: vi.fn((selection: { provider: string }) =>
        selection.provider === 'router'
          ? router
          : responders[selection.provider as keyof typeof responders],
      ),
    } as unknown as LlmClientFactory;

    await new DynamicModelSelectionUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(Object.values(responders).every((client) => !vi.mocked(client.ask).mock.calls.length))
      .toBe(true);
    expect(interaction.writeRoutedResponse).not.toHaveBeenCalled();
    expect(interaction.writeNotice).toHaveBeenCalledWith(
      expect.stringContaining('no se ejecutó ningún respondedor'),
    );
  });

  it('does not execute a responder for an unsupported category', async () => {
    const interaction = createInteraction(['consulta del usuario', '/exit']);
    const router = createClient(async () =>
      createResponse('router', JSON.stringify({ task: 'other' })),
    );
    const responders = {
      general: createClient(async () => createResponse('general', '')),
      code: createClient(async () => createResponse('code', '')),
      reasoning: createClient(async () => createResponse('reasoning', '')),
    };
    const factory = {
      create: vi.fn((selection: { provider: string }) =>
        selection.provider === 'router'
          ? router
          : responders[selection.provider as keyof typeof responders],
      ),
    } as unknown as LlmClientFactory;

    await new DynamicModelSelectionUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(
      Object.values(responders).every(
        (client) => vi.mocked(client.ask).mock.calls.length === 0,
      ),
    ).toBe(true);
    expect(interaction.writeRoutedResponse).not.toHaveBeenCalled();
  });
});
