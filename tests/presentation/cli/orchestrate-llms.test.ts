import { createInterface } from 'node:readline/promises';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  type LlmResponse,
  type LlmSelectorService,
} from '../../../src/application/index.js';
import { OrchestrateLlmCliInteraction } from '../../../src/presentation/index.js';

const emptyCatalog = {
  listActiveModels: () => [],
  findActiveModel: () => undefined,
  getPrice: () => undefined,
};

describe('OrchestrateLlmCliInteraction', () => {
  it('labels evaluated responses as Bilbo, including a correction', () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new OrchestrateLlmCliInteraction({
      selector: {} as LlmSelectorService,
      readline,
      limiter: new LlmUsageLimiterService({
        maxRequests: 10,
        windowMs: 600_000,
      }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
      output,
    });
    const response = {
      text: 'No lo sé.',
      usage: {
        provider: 'openai',
        model: 'test-model',
        providerRequests: 1,
        inputTokens: 1,
        outputTokens: 1,
      },
      toolsUsed: [],
      toolCallCount: 0,
    } satisfies LlmResponse;

    interaction.writeResponse(response, true);

    expect(output.read()?.toString()).toContain('Bilbo: (corregida; no reevaluada)');
    readline.close();
  });

  it('labels comparison responses and writes chunks incrementally', () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new OrchestrateLlmCliInteraction({
      selector: {} as LlmSelectorService,
      readline,
      limiter: new LlmUsageLimiterService({
        maxRequests: 10,
        windowMs: 600_000,
      }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
      output,
    });

    interaction.writeStreamStart('pregunta común');
    interaction.writeStreamChunk('pregunta común', 'Pregunta parcial');
    interaction.writeStreamEnd('pregunta común');
    interaction.writeStreamStart('competidor 2');

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('agente: Pregunta parcial\n');
    expect(text).toContain('competidor#2:');
    readline.close();
  });

  it('announces each role and delegates selection to the shared selector', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const selector = {
      listAvailableProviders: () => ['openai'],
      listAvailableModelOptions: () => [
        {
          provider: 'openai',
          model: 'test-model',
          type: 'chat',
          inputPricePerMillion: null,
          outputPricePerMillion: null,
          toolCalling: false,
          isActive: true,
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
      ],
    } as unknown as LlmSelectorService;
    const interaction = new OrchestrateLlmCliInteraction({
      selector,
      readline,
      limiter: new LlmUsageLimiterService({
        maxRequests: 10,
        windowMs: 600_000,
      }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
      output,
    });

    const selection = interaction.selectModel('juez de la comparación');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('1\n');
    await expect(selection).resolves.toEqual({
      provider: 'openai',
      model: 'test-model',
    });
    readline.close();

    expect(output.read()?.toString()).toContain(
      'Seleccionando proveedor y modelo para: juez de la comparación.',
    );
  });
});
