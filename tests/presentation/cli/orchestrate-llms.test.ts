import { createInterface } from 'node:readline/promises';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  type LlmSelectorService,
} from '../../../src/application/index.js';
import { OrchestrateLlmCliInteraction } from '../../../src/presentation/index.js';

const emptyCatalog = {
  listActiveModels: () => [],
  findActiveModel: () => undefined,
  getPrice: () => undefined,
};

describe('OrchestrateLlmCliInteraction', () => {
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
