import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { describe, expect, it, vi } from 'vitest';
import type {
  LlmResponse,
  LlmSelectorService,
  StreamingResponseUseCase,
} from '../../../src/application/index.js';
import {
  StreamingResponseCliInteraction,
  runMenu,
  writeStreamingResponseError,
  writeStreamingResponseResult,
} from '../../../src/presentation/index.js';
import { AppError } from '../../../src/shared/index.js';

/** Creates deterministic selector options for Streaming Response tests. */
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

/** Creates one normalized response for CLI presentation tests. */
function createResponse(): LlmResponse {
  return {
    text: 'Respuesta final que no debe volver a imprimirse.',
    usage: {
      provider: 'openai',
      model: 'test-model',
      providerRequests: 1,
      inputTokens: 4,
      outputTokens: 6,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

describe('Streaming Response CLI', () => {
  it('selects an LLM and retries blank questions through shared readline', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new StreamingResponseCliInteraction({
      selector: createSelector(),
      readline,
      output,
    });

    const selectionPromise = interaction.selectLlm();
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await expect(selectionPromise).resolves.toEqual({
      provider: 'openai',
      model: 'test-model',
    });

    const questionPromise = interaction.askQuestion();
    input.write('   \n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('¿Qué es TypeScript?\n');
    await expect(questionPromise).resolves.toBe('¿Qué es TypeScript?');

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Debe ingresar una pregunta.');
    expect(text).toContain('\nIngresa tu pregunta: ');
    readline.close();
  });

  it('colors the question prompt green and streamed agent label red on a TTY', async () => {
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const readline = {
      question: vi.fn().mockResolvedValue('pregunta'),
    };
    const interaction = new StreamingResponseCliInteraction({
      selector: createSelector(),
      readline: readline as never,
      output,
    });

    await interaction.askQuestion();
    interaction.beginResponse('pregunta');

    expect(readline.question).toHaveBeenCalledWith(
      '\n\u001B[32mIngresa tu pregunta:\u001B[0m ',
    );
    expect(output.read()?.toString()).toContain(
      '\n\u001B[31magente:\u001B[0m\n',
    );
  });

  it('writes chunks immediately and renders metrics without duplicating response text', () => {
    const output = new PassThrough();
    const interaction = new StreamingResponseCliInteraction({
      selector: createSelector(),
      readline: {} as never,
      output,
    });
    const question = 'x'.repeat(130);
    const lines: string[] = [];

    interaction.beginResponse(question);
    interaction.writeChunk('fragmento 1 ');
    interaction.writeChunk('fragmento 2');
    writeStreamingResponseResult({
      status: 'completed',
      sanitizedQuestion: question,
      response: createResponse(),
    }, (message) => lines.push(message));

    const streamedText = output.read()?.toString() ?? '';
    const finalText = lines.join('');
    expect(streamedText).not.toContain('Respuesta incremental para mejorar la experiencia de usuario.');
    expect(streamedText).not.toContain('Objetivo del agente:');
    expect(streamedText).toContain('\nagente:\nfragmento 1 ');
    expect(streamedText).toContain('fragmento 1 fragmento 2');
    expect(finalText).not.toContain('Respuesta final que no debe volver a imprimirse.');
    expect(finalText).toContain('🏢 Proveedor: openai');
    expect(finalText).toContain('🤖 Modelo: test-model');
    expect(finalText).toContain('📡 Requests físicos: 1');
    expect(finalText).toContain('🧾 Tokens Entrada: 4');
    expect(finalText).toContain('🧾 Tokens Salida: 6');
    expect(finalText).not.toContain(question);
    expect(finalText).not.toContain('Pregunta:');
  });

  it('renders cancellation and Guardrails rejection without provider output', () => {
    const cancelled: string[] = [];
    writeStreamingResponseResult(
      { status: 'cancelled' },
      (message) => cancelled.push(message),
    );
    expect(cancelled.join('')).toContain('Streaming Response cancelado.');

    const rejected: string[] = [];
    writeStreamingResponseResult({
      status: 'rejected',
      guardrail: {
        safe: false,
        sanitized: 'pregunta bloqueada',
        code: 'PROMPT_INJECTION_DETECTED',
        patternId: 'es.ignore-instructions',
        reason: 'Prompt rechazado.',
      },
    }, (message) => rejected.push(message));
    expect(rejected.join('')).toContain('No se realizó ninguna llamada LLM.');
  });

  it('executes option 4, displays chunks and returns to the menu', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        interaction.beginResponse('¿Qué es TypeScript?');
        interaction.writeChunk('respuesta en ');
        interaction.writeChunk('streaming');
        return {
          status: 'completed',
          sanitizedQuestion: '¿Qué es TypeScript?',
          response: createResponse(),
        };
      }),
    } as unknown as StreamingResponseUseCase;

    const menuPromise = runMenu({
      input,
      output,
      streamingResponseUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('4\n0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(useCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('respuesta en streaming');
    expect(text).toContain('\nagente:\nrespuesta en streaming');
    expect(text).not.toContain('Pregunta: ¿Qué es TypeScript?');
    expect(text).toContain('⚡ Asistente de documentación técnica, programación y análisis de código; rechaza temas fuera de ese alcance.');
    expect(text).not.toContain('║    Streaming Response    ║');
    expect(text).not.toContain('Respuesta final que no debe volver a imprimirse.');
    expect(text).toContain('📡 Requests físicos: 1');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('preserves partial output and hides provider details after a streaming failure', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        interaction.beginResponse('pregunta parcial');
        interaction.writeChunk('fragmento conservado');
        throw new Error('secret provider details');
      }),
    } as unknown as StreamingResponseUseCase;

    const menuPromise = runMenu({
      input,
      output,
      streamingResponseUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('4\n0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('fragmento conservado');
    expect(text).toContain('La respuesta parcial se conserva.');
    expect(text).not.toContain('secret provider details');
    expect(text).not.toContain('Tokens Entrada');
  });

  it('provides a safe standalone partial-stream error message', () => {
    const lines: string[] = [];

    writeStreamingResponseError((message) => lines.push(message));

    expect(lines.join('')).toContain('No se pudo completar el streaming.');
    expect(lines.join('')).toContain('Causa: el proveedor no pudo iniciar o completar la respuesta.');
    expect(lines.join('')).not.toContain('stack');
  });

  it('exposes the sanitized provider cause for an unspecified error', () => {
    const lines: string[] = [];
    const error = new AppError(
      'Internal provider error.',
      'LLM_STREAM_PROVIDER_ERROR',
      { context: { providerMessage: 'The model does not support streaming.' } },
    );

    writeStreamingResponseError((message) => lines.push(message), error);

    expect(lines.join('')).toContain(
      'Detalle del proveedor: The model does not support streaming.',
    );
    expect(lines.join('')).not.toContain('Internal provider error.');
  });
});
