import { describe, expect, it, vi } from 'vitest';
import type {
  ComparisonInteractionPort,
  LlmClient,
  LlmClientFactory,
  LlmResponse,
} from '../../../../src/application/index.js';
import {
  ComparisonUseCase,
} from '../../../../src/application/index.js';
import type { GuardrailsService } from '../../../../src/application/index.js';

/** Creates a normalized response for one successful comparison call. */
function createResponse(provider: string, text: string): LlmResponse {
  return {
    text,
    usage: {
      provider,
      model: `${provider}-model`,
      providerRequests: 1,
      inputTokens: 10,
      outputTokens: 8,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates a selection interaction that returns each configured role in order. */
function createInteraction(
  selections: Array<{ provider: string; model: string } | null>,
  competitorCount = selections.length - 2,
): ComparisonInteractionPort {
  const selectModel = vi.fn();
  for (const selection of selections) {
    selectModel.mockResolvedValueOnce(selection);
  }

  return {
    selectCompetitorCount: vi.fn().mockResolvedValue(competitorCount),
    selectModel,
  };
}

/** Creates the injected Guardrails double used by comparison tests. */
function createGuardrails(
  checkInput = vi.fn((input: string) => ({ safe: true, sanitized: input })),
): GuardrailsService {
  return { checkInput } as unknown as GuardrailsService;
}

/** Creates a provider-neutral client whose ask operation uses the supplied handler. */
function createClient(
  ask: LlmClient['ask'],
): LlmClient {
  return { ask, stream: vi.fn() };
}

const validRanking = JSON.stringify({
  ranking: [
    { competitorId: 'competitor-1', rank: 1 },
    { competitorId: 'competitor-2', rank: 2 },
  ],
});

describe('ComparisonUseCase', () => {
  it('starts every competitor before waiting and validates the returned ranking', async () => {
    const interaction = createInteraction([
      { provider: 'generator', model: 'question' },
      { provider: 'first', model: 'answer' },
      { provider: 'second', model: 'answer' },
      { provider: 'judge', model: 'ranker' },
    ]);
    vi.mocked(interaction.selectModel).mockImplementation(async (role) => {
      return role === 'pregunta común'
        ? { provider: 'generator', model: 'question' }
        : role === 'competidor 1'
          ? { provider: 'first', model: 'answer' }
          : role === 'competidor 2'
            ? { provider: 'second', model: 'answer' }
            : { provider: 'judge', model: 'ranker' };
    });

    let releaseCompetitors!: () => void;
    let notifyAllStarted!: () => void;
    const competitorsStarted = new Promise<void>((resolve) => {
      notifyAllStarted = resolve;
    });
    const competitorGate = new Promise<void>((resolve) => {
      releaseCompetitors = resolve;
    });
    let startedCompetitors = 0;
    const factory = {
      create: vi.fn(({ provider }: { provider: string }) =>
        createClient(async () => {
          if (provider === 'generator') {
            return createResponse(provider, '¿Cómo priorizarías estas tareas?');
          }
          if (provider === 'judge') return createResponse(provider, validRanking);
          startedCompetitors += 1;
          if (startedCompetitors === 2) notifyAllStarted();
          await competitorGate;
          return createResponse(provider, `${provider} response`);
        }),
      ),
    } as unknown as LlmClientFactory;

    const execution = new ComparisonUseCase(createGuardrails(), factory).execute(
      interaction,
    );
    await competitorsStarted;
    expect(startedCompetitors).toBe(2);
    releaseCompetitors();

    const result = await execution;
    expect(result.status).toBe('completed');
    if (result.status !== 'completed') return;
    expect(result.ranking?.ranking).toEqual([
      { competitorId: 'competitor-1', rank: 1 },
      { competitorId: 'competitor-2', rank: 2 },
    ]);
    expect(result.completedCalls.map(({ role }) => role)).toContain(
      'juez de la comparación',
    );
    expect(vi.mocked(interaction.selectModel).mock.calls.map(([role]) => role)).toEqual([
      'pregunta común',
      'competidor 1',
      'competidor 2',
      'juez de la comparación',
    ]);
  });

  it('classifies successful competitors when another participant fails', async () => {
    const interaction = createInteraction([
      { provider: 'generator', model: 'question' },
      { provider: 'first', model: 'answer' },
      { provider: 'failed', model: 'answer' },
      { provider: 'last', model: 'answer' },
      { provider: 'judge', model: 'ranker' },
    ]);
    const factory = {
      create: vi.fn(({ provider }: { provider: string }) =>
        createClient(async () => {
          if (provider === 'generator') {
            return createResponse(provider, '¿Cómo priorizarías estas tareas?');
          }
          if (provider === 'failed') throw new Error('private provider detail');
          if (provider === 'judge') {
            return createResponse(
              provider,
              JSON.stringify({
                ranking: [
                  { competitorId: 'competitor-1', rank: 1 },
                  { competitorId: 'competitor-3', rank: 2 },
                ],
              }),
            );
          }
          return createResponse(provider, `${provider} response`);
        }),
      ),
    } as unknown as LlmClientFactory;

    const result = await new ComparisonUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(result.status).toBe('completed');
    if (result.status !== 'completed') return;
    expect(result.competitors.map(({ status }) => status)).toEqual([
      'completed',
      'failed',
      'completed',
    ]);
    expect(result.competitors[1]).toMatchObject({
      status: 'failed',
      competitor: { id: 'competitor-2' },
      errorSummary: expect.not.stringContaining('private provider detail'),
    });
    expect(result.ranking?.ranking).toHaveLength(2);
    expect(result.completedCalls.map(({ role }) => role)).toContain(
      'juez de la comparación',
    );
  });

  it('does not call the judge when fewer than two competitors succeed', async () => {
    const interaction = createInteraction([
      { provider: 'generator', model: 'question' },
      { provider: 'first', model: 'answer' },
      { provider: 'failed', model: 'answer' },
      { provider: 'judge', model: 'ranker' },
    ]);
    const factory = {
      create: vi.fn(({ provider }: { provider: string }) =>
        createClient(async () => {
          if (provider === 'generator') {
            return createResponse(provider, '¿Cómo priorizarías estas tareas?');
          }
          if (provider === 'failed') throw new Error('provider unavailable');
          return createResponse(provider, 'respuesta disponible');
        }),
      ),
    } as unknown as LlmClientFactory;

    const result = await new ComparisonUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(result.status).toBe('completed');
    expect(factory.create).not.toHaveBeenCalledWith({
      provider: 'judge',
      model: 'ranker',
    });
    if (result.status === 'completed') expect(result.ranking).toBeNull();
  });

  it('keeps completed answers and rejects an invalid judge ranking', async () => {
    const interaction = createInteraction([
      { provider: 'generator', model: 'question' },
      { provider: 'first', model: 'answer' },
      { provider: 'second', model: 'answer' },
      { provider: 'judge', model: 'ranker' },
    ]);
    const factory = {
      create: vi.fn(({ provider }: { provider: string }) =>
        createClient(async () => {
          if (provider === 'generator') {
            return createResponse(provider, '¿Cómo priorizarías estas tareas?');
          }
          if (provider === 'judge') {
            return createResponse(
              provider,
              JSON.stringify({
                ranking: [
                  { competitorId: 'competitor-1', rank: 1 },
                  { competitorId: 'competitor-1', rank: 2 },
                ],
              }),
            );
          }
          return createResponse(provider, `${provider} response`);
        }),
      ),
    } as unknown as LlmClientFactory;

    const result = await new ComparisonUseCase(
      createGuardrails(),
      factory,
    ).execute(interaction);

    expect(result.status).toBe('completed');
    if (result.status !== 'completed') return;
    expect(result.competitors).toHaveLength(2);
    expect(result.ranking).toBeNull();
    expect(result.rankingError).toBeDefined();
    expect(result.completedCalls).toHaveLength(4);
  });
});
