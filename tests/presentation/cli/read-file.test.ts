import { createInterface } from 'node:readline/promises';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import type {
  LlmResponse,
  LlmSelectorService,
  ReadFileUseCase,
  SourceFile,
} from '../../../src/application/index.js';
import {
  ReadFileCliInteraction,
  runMenu,
  writeReadFileError,
  writeReadFileResult,
} from '../../../src/presentation/index.js';

/** Creates a deterministic provider/model selector for Read File CLI tests. */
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

/** Creates a normalized LLM response for final Read File metrics. */
function createResponse(): LlmResponse {
  return {
    text: 'Respuesta completa que no debe duplicarse.',
    usage: {
      provider: 'openai',
      model: 'test-model',
      providerRequests: 1,
      inputTokens: 10,
      outputTokens: 20,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates the fixed source-file identity used by presentation tests. */
function createSourceFile(): SourceFile {
  return {
    content: 'public class Service\n{\n    public void Run() { }\n}\n',
    fileName: 'rest-api.service.cs',
    filePath: 'data/code-review/rest-api.service.cs',
  };
}

describe('Read File CLI', () => {
  it('selects an LLM through the shared readline and prints the complete numbered file', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new ReadFileCliInteraction({
      selector: createSelector(),
      readline,
      output,
    });
    const sourceFile = createSourceFile();

    const selectionPromise = interaction.selectLlm();
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await expect(selectionPromise).resolves.toEqual({
      provider: 'openai',
      model: 'test-model',
    });

    interaction.presentSourceFile(sourceFile);
    interaction.beginResponse();
    interaction.writeChunk('hallazgo');

    const text = output.read()?.toString() ?? '';
    expect(text).not.toContain('Analizar codigo fuente y responder en streaming');
    expect(text).not.toContain('║        Read File         ║');
    expect(text).toContain(
      `Analiza el siguiente archivo: ${sourceFile.filePath}\n\nCódigo fuente:\n\n`,
    );
    expect(text).toContain('1 | public class Service');
    expect(text).toContain('4 | }');
    expect(text).toContain('\nagente:\nhallazgo');
    readline.close();
  });

  it('colors the file-review prompt green and agent label red on a TTY', () => {
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const interaction = new ReadFileCliInteraction({
      selector: createSelector(),
      readline: {} as never,
      output,
    });

    interaction.presentSourceFile(createSourceFile());
    interaction.beginResponse();

    const text = output.read()?.toString() ?? '';
    expect(text).toContain(
      '\u001B[32mAnaliza el siguiente archivo:\u001B[0m',
    );
    expect(text).toContain('\u001B[31magente:\u001B[0m');
  });

  it('renders completion metrics without repeating the streamed response', () => {
    const lines: string[] = [];

    writeReadFileResult({
      status: 'completed',
      sourceFile: createSourceFile(),
      response: createResponse(),
    }, (message) => lines.push(message));

    const text = lines.join('');
    expect(text).toContain('Líneas: 4');
    expect(text).toContain('Caracteres: 51');
    expect(text).toContain('🏢 Proveedor: openai');
    expect(text).toContain('🤖 Modelo: test-model');
    expect(text).toContain('📡 Requests físicos: 1');
    expect(text).not.toContain('Respuesta completa que no debe duplicarse.');
  });

  it('renders cancellation, Guardrails rejection, and safe errors', () => {
    const cancelled: string[] = [];
    writeReadFileResult({ status: 'cancelled' }, (message) => cancelled.push(message));
    expect(cancelled.join('')).toContain('Read File cancelado.');

    const rejected: string[] = [];
    writeReadFileResult({
      status: 'rejected',
      guardrail: {
        safe: false,
        sanitized: '',
        code: 'GUARDRAIL_INPUT_TOO_LONG',
        reason: 'El archivo supera el límite.',
      },
    }, (message) => rejected.push(message));
    expect(rejected.join('')).toContain('No se realizó ninguna llamada LLM.');
    expect(rejected.join('')).toContain('GUARDRAIL_INPUT_TOO_LONG');

    const failed: string[] = [];
    writeReadFileError((message) => failed.push(message), new Error('private path'));
    expect(failed.join('')).toContain('No se pudo completar el análisis del archivo.');
    expect(failed.join('')).not.toContain('private path');
  });

  it('executes option 5 and returns to the main menu after streaming', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        const sourceFile = createSourceFile();
        interaction.presentSourceFile(sourceFile);
        interaction.beginResponse();
        interaction.writeChunk('revisión incremental');
        return {
          status: 'completed',
          sourceFile,
          response: createResponse(),
        };
      }),
    } as unknown as ReadFileUseCase;

    const menuPromise = runMenu({
      input,
      output,
      readFileUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('5\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(useCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('revisión incremental');
    expect(text).toContain('Líneas: 4');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
    expect(text).not.toContain('Caso seleccionado: Read file and call LLM');
    expect(text).not.toContain('Respuesta completa que no debe duplicarse.');
  });

  it('returns to the menu when the LLM selection is cancelled', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        const selection = await interaction.selectLlm();
        expect(selection).toBeNull();
        return { status: 'cancelled' };
      }),
    } as unknown as ReadFileUseCase;

    const menuPromise = runMenu({
      input,
      output,
      readFileUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('5\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(useCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('Read File cancelado.');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });
});
