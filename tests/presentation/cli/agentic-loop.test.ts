import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { describe, expect, it, vi } from 'vitest';
import type {
  ConversationStats,
  LlmMessage,
  LlmSelectorService,
  LlmToolDefinition,
} from '../../../src/application/index.js';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../../src/application/index.js';
import {
  AgenticLoopCliInteraction,
  type AgenticLoopCliInteractionDependencies,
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
      toolCalling: true,
      isActive: true,
      updatedAt: '2026-12-10T00:00:00.000Z',
    }],
  } as unknown as LlmSelectorService;
}

/** Creates shared usage services for CLI adapter tests. */
function createUsageServices(): Pick<
  AgenticLoopCliInteractionDependencies,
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

/** Creates a lightweight readline double with queued answers. */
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

/** Creates an Agentic Loop CLI adapter with explicit test dependencies. */
function createInteraction(
  output: PassThrough,
  readline = createReadline([]),
): AgenticLoopCliInteraction {
  return new AgenticLoopCliInteraction({
    selector: createSelector(),
    readline: readline as never,
    output,
    ...createUsageServices(),
  });
}

/** Returns representative local conversation statistics. */
function createStats(): ConversationStats {
  return {
    turns: 2,
    providerRequests: 3,
    inputTokens: 10,
    outputTokens: 20,
    toolCallsLastTurn: 1,
    toolsUsedLastTurn: ['read_file'],
    estimatedContextTokens: 15,
  };
}

describe('Agentic Loop CLI interaction', () => {
  it('uses the shared provider and model selector', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new AgenticLoopCliInteraction({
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

  it('reads raw input and returns null when the shared readline is closed', async () => {
    const output = new PassThrough();
    const readline = createReadline(['  pregunta  ']);
    const interaction = createInteraction(output, readline);

    await expect(interaction.readInput()).resolves.toBe('  pregunta  ');
    expect(readline.question).toHaveBeenCalledWith('yo: ');

    readline.question.mockRejectedValue(new Error('readline closed'));
    await expect(interaction.readInput()).resolves.toBeNull();
  });

  it('colors only interaction labels and command names for terminal output', async () => {
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const readline = createReadline(['pregunta']);
    const interaction = createInteraction(output, readline);

    await interaction.readInput();
    interaction.beginResponse('pregunta');
    interaction.writeChunk('respuesta parcial');
    interaction.showCommands();
    interaction.showTurnCommands();
    const text = output.read()?.toString() ?? '';

    expect(readline.question).toHaveBeenCalledWith(
      '\u001B[32myo:\u001B[0m ',
    );
    expect(text).toContain('\u001B[31magente:\u001B[0m ');
    expect(text).toContain('\u001B[35m/history\u001B[0m');
    expect(text).toContain('\u001B[32m/tools\u001B[0m');
    expect(text).toContain('respuesta parcial');
  });

  it('shows tool names and descriptions without schemas and hides internal history', () => {
    const output = new PassThrough();
    const interaction = createInteraction(output);
    const definitions: readonly LlmToolDefinition[] = [
      {
        name: 'read_file',
        description: 'Read a source file.',
        inputSchema: {
          type: 'object',
          properties: { file_path: { type: 'string' } },
        },
      },
    ];
    const history: readonly LlmMessage[] = [
      { role: 'system', content: 'hidden system prompt' },
      { role: 'user', content: 'full user question' },
      { role: 'tool', content: 'hidden tool result' },
      { role: 'assistant', content: 'full assistant response' },
    ];

    interaction.writeTools(definitions);
    interaction.writeHistory(history);
    const text = output.read()?.toString() ?? '';

    expect(text).toContain('read_file');
    expect(text).toContain('Read a source file.');
    expect(text).not.toContain('Parámetros:');
    expect(text).not.toContain('"file_path"');
    expect(text).not.toContain('"properties"');
    expect(text).toContain('full user question');
    expect(text).toContain('full assistant response');
    expect(text).not.toContain('hidden system prompt');
    expect(text).not.toContain('hidden tool result');
  });

  it('reports an empty history and presents local statistics and summary', () => {
    const output = new PassThrough();
    const interaction = createInteraction(output);

    interaction.writeHistory([]);
    interaction.writeStats(createStats());
    interaction.writeSummary(createStats());
    const text = output.read()?.toString() ?? '';

    expect(text).toContain('El historial está vacío.');
    expect(text).toContain('Tools último turno: 1');
    expect(text).toContain('Nombres de tools: read_file');
    expect(text).toContain('Resumen de la conversación');
  });

  it('delegates global usage to the shared limiter and tracker formatter', () => {
    const output = new PassThrough();
    const usageServices = createUsageServices();
    usageServices.limiter.consume();
    const interaction = new AgenticLoopCliInteraction({
      selector: createSelector(),
      readline: createReadline([]) as never,
      output,
      ...usageServices,
    });

    interaction.writeUsage();

    expect(output.read()?.toString()).toContain('Requests sesión: 0');
  });
});
