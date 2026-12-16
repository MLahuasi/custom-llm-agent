import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { describe, expect, it, vi } from 'vitest';
import type {
  LlmSelectorService,
  LlmUsage,
} from '../../../src/application/index.js';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../../src/application/index.js';
import {
  ChatCliInteraction,
  type ChatCliInteractionDependencies,
} from '../../../src/presentation/index.js';

/** Creates a selector with one active provider and chat model. */
function createSelector(): LlmSelectorService {
  return {
    listAvailableProviders: () => ['openai'],
    listAvailableModelOptions: () => [{
      provider: 'openai',
      model: 'test-model',
      type: 'chat',
      inputPricePerMillion: null,
      outputPricePerMillion: null,
      toolCalling: false,
      isActive: true,
      updatedAt: '2026-12-10T00:00:00.000Z',
    }],
  } as unknown as LlmSelectorService;
}

/** Creates shared usage services for CLI adapter tests. */
function createUsageServices(): Pick<
  ChatCliInteractionDependencies,
  'limiter' | 'tracker'
> {
  const catalog = {
    listActiveModels: () => [],
    findActiveModel: () => undefined,
    getPrice: () => undefined,
  };

  return {
    limiter: new LlmUsageLimiterService({ maxRequests: 3, windowMs: 1_000 }),
    tracker: new LlmUsageTrackerService(catalog),
  };
}

/** Creates normalized usage metrics for output tests. */
function createUsage(): LlmUsage {
  return {
    provider: 'openai',
    model: 'test-model',
    providerRequests: 1,
    inputTokens: 4,
    outputTokens: 6,
  };
}

/** Creates the subset of shared readline used by the interaction adapter. */
function createReadline(answers: string[]): {
  question: ReturnType<typeof vi.fn>;
  once: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  removeListener: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
} {
  return {
    question: vi.fn().mockImplementation(async () => answers.shift() ?? ''),
    once: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    close: vi.fn(),
  };
}

/** Creates a Chat CLI interaction with explicit test dependencies. */
function createInteraction(
  output: PassThrough,
  readline = createReadline([]),
): ChatCliInteraction {
  return new ChatCliInteraction({
    selector: createSelector(),
    readline: readline as never,
    output,
    ...createUsageServices(),
  });
}

describe('Chat CLI interaction', () => {
  it('uses the shared provider and model selector', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new ChatCliInteraction({
      selector: createSelector(),
      readline,
      output,
      ...createUsageServices(),
    });

    const selectionPromise = interaction.selectLlm();
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('1\n');
    await expect(selectionPromise).resolves.toEqual({
      provider: 'openai',
      model: 'test-model',
    });
    readline.close();
  });

  it('reads raw input with an uncolored prompt when output is redirected', async () => {
    const output = new PassThrough();
    const readline = createReadline(['  /exit  ']);
    const interaction = createInteraction(output, readline);

    await expect(interaction.readInput()).resolves.toBe('  /exit  ');

    expect(readline.question).toHaveBeenLastCalledWith('yo: ');
  });

  it('colors only the yo and agente labels for terminal output', async () => {
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const readline = createReadline(['pregunta']);
    const interaction = createInteraction(output, readline);

    await interaction.readInput();
    interaction.beginResponse('pregunta');
    interaction.writeChunk('respuesta parcial');
    const text = output.read()?.toString() ?? '';

    expect(readline.question).toHaveBeenCalledWith(
      '\u001B[32myo:\u001B[0m ',
    );
    expect(text).toContain('\u001B[31magente:\u001B[0m ');
    expect(text).toContain('respuesta parcial');
    expect(text).not.toContain('\u001B[32m\u001B[31m');
  });

  it('prints commands, local statistics and the local exit summary', () => {
    const output = new PassThrough();
    const interaction = createInteraction(output);

    interaction.showCommands();
    interaction.writeStats({
      turns: 2,
      providerRequests: 3,
      inputTokens: 10,
      outputTokens: 20,
      toolCallsLastTurn: 0,
      toolsUsedLastTurn: [],
      estimatedContextTokens: 15,
    });
    interaction.writeSummary({
      turns: 2,
      providerRequests: 3,
      inputTokens: 10,
      outputTokens: 20,
      toolCallsLastTurn: 0,
      toolsUsedLastTurn: [],
      estimatedContextTokens: 15,
    });
    const text = output.read()?.toString() ?? '';

    expect(text).toContain('/clear');
    expect(text).toContain('/stats');
    expect(text).toContain('/usage');
    expect(text).toContain('/exit');
    expect(text).toContain('Turnos: 2');
    expect(text).toContain('Requests físicos: 3');
    expect(text).toContain('Tokens entrada: 10');
    expect(text).toContain('Tokens salida: 20');
    expect(text).toContain('Contexto estimado: 15 tokens');
    expect(text).toContain('Tools último turno: 0');
    expect(text).toContain('Nombres de tools: ninguna');
    expect(text).toContain('Resumen de la conversación');
  });

  it('uses the shared usage formatter for global usage and per-turn metrics', () => {
    const output = new PassThrough();
    const dependencies = createUsageServices();
    dependencies.limiter.consume();
    dependencies.tracker.record(createUsage());
    const interaction = new ChatCliInteraction({
      selector: createSelector(),
      readline: createReadline([]) as never,
      output,
      ...dependencies,
    });

    interaction.writeUsage();
    interaction.writeTurnUsage(createUsage());
    const text = output.read()?.toString() ?? '';

    expect(text).toContain('Requests sesión: 1');
    expect(text).toContain('Requests últimos 1s: 1');
    expect(text).toContain('Tokens Entrada: 4');
    expect(text).toContain('Tokens Salida: 6');
    expect(text).toContain('Proveedor: openai');
    expect(text).toContain('Modelo: test-model');
    expect(text).toContain('Requests físicos: 1');
  });

  it('returns null when the shared readline interface is closed', async () => {
    const output = new PassThrough();
    const readline = createReadline([]);
    readline.question.mockRejectedValue(new Error('readline closed'));
    const interaction = createInteraction(output, readline);

    await expect(interaction.readInput()).resolves.toBeNull();
  });
});
