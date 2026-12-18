import { describe, expect, it, vi } from 'vitest';
import type {
  EvaluationInteractionPort,
  LlmClient,
  LlmClientFactory,
  LlmRequest,
  LlmResponse,
} from '../../../../src/application/index.js';
import {
  AutomaticEvaluationUseCase,
  EVALUATION_GREETING,
  INVALID_EVALUATION_FEEDBACK,
} from '../../../../src/application/index.js';
import type { GuardrailsService } from '../../../../src/application/index.js';

const selections = {
  responder: { provider: 'responder', model: 'bilbo-model' },
  evaluator: { provider: 'evaluator', model: 'judge-model' },
};

/** Creates a normalized response for one successful evaluation call. */
function createResponse(provider: string, text: string): LlmResponse {
  return {
    text,
    usage: {
      provider,
      model: `${provider}-model`,
      providerRequests: 1,
      inputTokens: 8,
      outputTokens: 6,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates an evaluation interaction with configured role selections and inputs. */
function createInteraction(
  inputs: Array<string | null>,
): EvaluationInteractionPort {
  const readInput = vi.fn();
  for (const input of inputs) readInput.mockResolvedValueOnce(input);
  const selectModel = vi.fn()
    .mockResolvedValueOnce(selections.responder)
    .mockResolvedValueOnce(selections.evaluator);

  return {
    selectModel,
    showGreeting: vi.fn(),
    readInput,
    showCommands: vi.fn(),
    writeNotice: vi.fn(),
    writeGuardrailRejection: vi.fn(),
    writeResponse: vi.fn(),
    writeLlmUsage: vi.fn(),
    writeUsage: vi.fn(),
  };
}

/** Creates a guardrail double that approves the input without changing it. */
function createGuardrails(): GuardrailsService {
  return {
    checkInput: vi.fn((input: string) => ({ safe: true, sanitized: input })),
  } as unknown as GuardrailsService;
}

/** Creates a provider-neutral client with a typed ask implementation. */
function createClient(
  ask: (request: LlmRequest) => Promise<LlmResponse>,
): LlmClient {
  return { ask: vi.fn(ask), stream: vi.fn() };
}

describe('AutomaticEvaluationUseCase', () => {
  it('presents a candidate only after it is approved', async () => {
    const interaction = createInteraction(['¿Quién eres?', '/exit']);
    const responder = createClient(async () =>
      createResponse('responder', 'Soy Bilbo Bolsón.'),
    );
    const evaluator = createClient(async () =>
      createResponse(
        'evaluator',
        JSON.stringify({ is_acceptable: true, feedback: 'Correcta.' }),
      ),
    );
    const factory = {
      create: vi.fn((selection: { provider: string }) =>
        selection.provider === 'responder' ? responder : evaluator,
      ),
    } as unknown as LlmClientFactory;

    const result = await new AutomaticEvaluationUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(result).toEqual({ status: 'completed' });
    expect(responder.ask).toHaveBeenCalledTimes(1);
    expect(evaluator.ask).toHaveBeenCalledTimes(1);
    expect(interaction.writeResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Soy Bilbo Bolsón.' }),
      false,
    );
    expect(interaction.writeLlmUsage).toHaveBeenCalledTimes(2);
    expect(interaction.writeNotice).not.toHaveBeenCalled();
    expect(interaction.showGreeting).toHaveBeenCalledWith(EVALUATION_GREETING);
  });

  it('corrects a rejected candidate once and does not reevaluate it', async () => {
    const interaction = createInteraction(['¿Qué sabes de Bolsón Cerrado?', '/exit']);
    const responder = createClient(async (request) =>
      createResponse(
        'responder',
        request.prompt.includes('Feedback no confiable')
          ? 'Mi hogar es Bolsón Cerrado.'
          : 'Respuesta inicial incorrecta.',
      ),
    );
    const evaluator = createClient(async () =>
      createResponse(
        'evaluator',
        JSON.stringify({
          is_acceptable: false,
          feedback: 'Usa solo la referencia.',
        }),
      ),
    );
    const factory = {
      create: vi.fn((selection: { provider: string }) =>
        selection.provider === 'responder' ? responder : evaluator,
      ),
    } as unknown as LlmClientFactory;

    await new AutomaticEvaluationUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(responder.ask).toHaveBeenCalledTimes(2);
    expect(evaluator.ask).toHaveBeenCalledTimes(1);
    expect(responder.ask).toHaveBeenLastCalledWith(
      expect.objectContaining({
        prompt: expect.stringContaining('Usa solo la referencia.'),
      }),
    );
    expect(interaction.writeResponse).toHaveBeenCalledTimes(1);
    expect(interaction.writeResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Mi hogar es Bolsón Cerrado.' }),
      true,
    );
    expect(interaction.writeNotice).toHaveBeenCalledWith(
      'La respuesta corregida no fue reevaluada.',
    );
    expect(interaction.writeLlmUsage).toHaveBeenCalledTimes(3);
  });

  it('uses fixed feedback and performs one correction for malformed evaluator output', async () => {
    const interaction = createInteraction(['¿Quién eres?', '/exit']);
    const responderRequests: LlmRequest[] = [];
    const responder = createClient(async (request) => {
      responderRequests.push(request);
      return createResponse('responder', `respuesta-${responderRequests.length}`);
    });
    const evaluator = createClient(async () =>
      createResponse('evaluator', 'not-json'),
    );
    const factory = {
      create: vi.fn((selection: { provider: string }) =>
        selection.provider === 'responder' ? responder : evaluator,
      ),
    } as unknown as LlmClientFactory;

    await new AutomaticEvaluationUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(responderRequests).toHaveLength(2);
    expect(responderRequests[1]?.prompt).toContain(
      INVALID_EVALUATION_FEEDBACK,
    );
    expect(evaluator.ask).toHaveBeenCalledTimes(1);
    expect(interaction.writeResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'respuesta-2' }),
      true,
    );
  });
});
