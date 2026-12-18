import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

import type {
  DevAssistantScenario,
  LlmSelectorService,
  RagIndex,
} from '../../../src/application/index.js';
import {
  DevAssistantCliInteraction,
  runDevAssistantMenu,
} from '../../../src/presentation/index.js';
import type {
  DevAssistantCliDependencies,
  DevAssistantCliSession,
} from '../../../src/presentation/index.js';
import { describe, expect, it, vi } from 'vitest';

/** Readline test double with a deterministic sequence of user answers. */
class ScriptedReadline extends EventEmitter {
  private readonly answers: string[];
  public readonly prompts: string[] = [];

  /** Creates a readline double that consumes the provided answer sequence.
   *
   * @param answers Answers returned by successive questions.
   */
  public constructor(answers: readonly string[]) {
    super();
    this.answers = [...answers];
  }

  /** Returns the next scripted answer or rejects when the script is exhausted.
   *
   * @param _prompt Prompt ignored by this scripted input.
   * @returns Next scripted answer.
   */
  public async question(prompt: string): Promise<string> {
    this.prompts.push(prompt);
    const answer = this.answers.shift();
    if (answer === undefined) {
      throw new Error('No scripted answer remains.');
    }
    return answer;
  }
}

/** Creates the selector surface required by the shared embedding/chat selector. */
function createSelector(): LlmSelectorService {
  return {
    listAvailableProviders: vi.fn(() => ['openai']),
    listAvailableModelOptions: vi.fn(() => [
      {
        provider: 'openai',
        model: 'text-embedding-3-small',
        type: 'embedding',
        isActive: true,
        inputPricePerMillion: 0.02,
        outputPricePerMillion: 0,
        toolCalling: false,
      },
    ]),
  } as unknown as LlmSelectorService;
}

/** Creates one fake initialized RAG session with mutable index availability. */
function createSession() {
  let hasDocuments = false;
  const ragIndex = {
    hasDocuments: vi.fn(async () => hasDocuments),
  } as unknown as RagIndex;
  const ingestion = {
    execute: vi.fn(async () => {
      hasDocuments = true;
      return { documentCount: 2, chunkCount: 4 };
    }),
  };
  const useCase = {
    execute: vi.fn(async (scenario: DevAssistantScenario) => ({
      status: 'cancelled' as const,
      scenario,
    })),
  };
  const session: DevAssistantCliSession = {
    useCase: useCase as unknown as DevAssistantCliSession['useCase'],
    ingestion: ingestion as unknown as DevAssistantCliSession['ingestion'],
    ragIndex,
    embeddingModel: 'text-embedding-3-small',
  };
  return { session, ingestion, useCase };
}

/** Creates shared CLI test dependencies and captures redirected output. */
function createDependencies(
  answers: readonly string[],
  initializeSession: DevAssistantCliDependencies['initializeSession'],
) {
  const readline = new ScriptedReadline(answers);
  const output = new PassThrough();
  const writes: string[] = [];
  output.on('data', (chunk: Buffer) => writes.push(chunk.toString()));
  const dependencies: DevAssistantCliDependencies = {
    selector: createSelector(),
    readline: readline as unknown as DevAssistantCliDependencies['readline'],
    limiter: {} as DevAssistantCliDependencies['limiter'],
    tracker: {} as DevAssistantCliDependencies['tracker'],
    output: output as unknown as DevAssistantCliDependencies['output'],
    initializeSession,
  };
  return { dependencies, writes, readline };
}

describe('runDevAssistantMenu', () => {
  it('ingests into the shared index before enabling scenarios', async () => {
    const { session, ingestion, useCase } = createSession();
    const setup = vi.fn(async () => session);
    const { dependencies, writes } = createDependencies(
      ['1', '1', '5', '2', '1', '1', 'A question for the docs', '6'],
      setup,
    );

    await expect(runDevAssistantMenu(dependencies)).resolves.toEqual({
      status: 'returned',
    });

    expect(setup).toHaveBeenCalledWith({
      provider: 'openai',
      model: 'text-embedding-3-small',
    });
    expect(ingestion.execute).toHaveBeenCalledWith('text-embedding-3-small');
    expect(useCase.execute).toHaveBeenCalledWith(
      'documentation-search',
      expect.any(DevAssistantCliInteraction),
    );
    expect(writes.join('')).toContain('El índice RAG está vacío');
    expect(writes.join('')).toContain('4. Registro de issues');
    expect(writes.join('')).toContain('Ingesta RAG completada: 2 documentos, 4 fragmentos indexados.');
  });

  it('keeps scenarios locked while the index remains empty', async () => {
    const { session, useCase } = createSession();
    const { dependencies, writes } = createDependencies(
      ['1', '1', '1', '6'],
      async () => session,
    );

    await expect(runDevAssistantMenu(dependencies)).resolves.toEqual({
      status: 'returned',
    });

    expect(useCase.execute).not.toHaveBeenCalled();
    expect(writes.join('')).toContain('El índice RAG está vacío');
    expect(writes.join('')).not.toContain('Exploración de código\n');
    expect(writes.join('')).toContain('Opción no válida');
  });

  it('does not initialize the RAG runtime if embedding selection is cancelled', async () => {
    const setup = vi.fn(async () => createSession().session);
    const { dependencies } = createDependencies(['0'], setup);

    await expect(runDevAssistantMenu(dependencies)).resolves.toEqual({
      status: 'cancelled',
    });
    expect(setup).not.toHaveBeenCalled();
  });

  it('does not include ANSI colors in non-interactive output', async () => {
    const { session } = createSession();
    const { dependencies, writes } = createDependencies(
      ['1', '1', '6'],
      async () => session,
    );

    await runDevAssistantMenu(dependencies);

    expect(writes.join('')).not.toContain('\u001B[');
  });

  it('uses yellow scenario headings and green/red turn labels only on TTY', async () => {
    const readline = new ScriptedReadline(['What does this module do?']);
    const output = Object.assign(new PassThrough(), { isTTY: true });
    const writes: string[] = [];
    output.on('data', (chunk: Buffer) => writes.push(chunk.toString()));
    const interaction = new DevAssistantCliInteraction({
      selector: createSelector(),
      readline: readline as unknown as DevAssistantCliDependencies['readline'],
      limiter: {} as DevAssistantCliDependencies['limiter'],
      tracker: {} as DevAssistantCliDependencies['tracker'],
      output: output as unknown as DevAssistantCliDependencies['output'],
      embeddingSelection: {
        provider: 'openai',
        model: 'text-embedding-3-small',
      },
    });

    interaction.showScenario('code-exploration');
    await interaction.askQuestion();
    interaction.writeChunk('The answer.');

    const text = writes.join('');
    expect(text).toContain('\u001B[33m╔');
    expect(readline.prompts[0]).toContain('\u001B[32myo:\u001B[0m');
    expect(readline.prompts[0]).not.toContain('Pregunta o tarea:');
    expect(text).toContain('\u001B[31magente:\u001B[0m');
  });
});
