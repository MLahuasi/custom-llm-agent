import { PassThrough } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { describe, expect, it, vi } from 'vitest';
import type {
  LlmResponse,
  LlmSelectorService,
  SystemPromptUseCase,
} from '../../../src/application/index.js';
import {
  CODE_REVIEWER_PROMPT,
  CODIGO_CON_PROBLEMAS,
} from '../../../src/application/use-cases/system-prompt/index.js';
import {
  SystemPromptCliInteraction,
  runMenu,
  writeSystemPromptResult,
} from '../../../src/presentation/index.js';

/** Creates one normalized response for CLI presentation tests. */
function createResponse(): LlmResponse {
  return {
    text: 'Respuesta completa de la revisión.',
    usage: {
      provider: 'openai',
      model: 'test-model',
      providerRequests: 1,
      inputTokens: 12,
      outputTokens: 15,
    },
    toolsUsed: [],
    toolCallCount: 0,
  };
}

/** Creates deterministic selector options for the System Prompt CLI tests. */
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

describe('System Prompt CLI', () => {
  it('selects an LLM through the shared readline adapter', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const interaction = new SystemPromptCliInteraction({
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
    input.end();
    readline.close();
  });

  it('prints the code once, the complete response, and usage metrics', () => {
    const lines: string[] = [];

    writeSystemPromptResult({
      status: 'completed',
      problematicCode: CODIGO_CON_PROBLEMAS,
      response: createResponse(),
    }, (message) => lines.push(message));

    const text = lines.join('');
    expect(text.split(CODIGO_CON_PROBLEMAS)).toHaveLength(2);
    expect(text).not.toContain('║      System Prompt       ║');
    expect(text).not.toContain('System prompt configurado para analizar código fuente.');
    expect(text).not.toContain('Ejecutando revisión');
    expect(text).toContain(
      `yo: Analiza este código con problemas:\n\n\`\`\`javascript\n${CODIGO_CON_PROBLEMAS}\`\`\`\n\nagente:\n`,
    );
    expect(text).not.toContain('Código con problemas:');
    expect(text).not.toContain('Respuesta:');
    expect(text).toContain('Respuesta completa de la revisión.');
    expect(text).toContain('🏢 Proveedor: openai');
    expect(text).toContain('🤖 Modelo: test-model');
    expect(text).toContain('📡 Requests físicos: 1');
    expect(text).toContain('🧾 Tokens Entrada: 12');
    expect(text).toContain('🧾 Tokens Salida: 15');
    expect(text).not.toContain(CODE_REVIEWER_PROMPT);
  });

  it('colors the yo and agente labels only for terminal output', () => {
    const lines: string[] = [];

    writeSystemPromptResult({
      status: 'completed',
      problematicCode: CODIGO_CON_PROBLEMAS,
      response: createResponse(),
    }, (message) => lines.push(message), true);

    const text = lines.join('');
    expect(text).toContain('\u001B[32myo:\u001B[0m');
    expect(text).toContain('\u001B[31magente:\u001B[0m');
  });

  it('renders cancellation and Guardrails rejection without an LLM call', () => {
    const cancelled: string[] = [];
    writeSystemPromptResult(
      { status: 'cancelled' },
      (message) => cancelled.push(message),
    );
    expect(cancelled.join('')).toContain('System Prompt cancelado.');

    const rejected: string[] = [];
    writeSystemPromptResult({
      status: 'rejected',
      guardrail: {
        safe: false,
        sanitized: 'prompt bloqueado',
        code: 'PROMPT_INJECTION_DETECTED',
        patternId: 'es.ignore-instructions',
        reason: 'Prompt rechazado.',
      },
    }, (message) => rejected.push(message));
    expect(rejected.join('')).toContain('No se realizó ninguna llamada LLM.');
  });

  it('executes option 3 and returns immediately to the menu', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockResolvedValue({
        status: 'completed',
        problematicCode: CODIGO_CON_PROBLEMAS,
        response: createResponse(),
      }),
    } as unknown as SystemPromptUseCase;

    const menuPromise = runMenu({
      input,
      output,
      systemPromptUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('3\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('1\n0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(useCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('🧠 Code review sénior: busca bugs, riesgos de seguridad y mejoras relevantes.');
    expect(text).toContain('yo: Analiza este código con problemas:');
    expect(text).toContain('\nagente:\nRespuesta completa de la revisión.');
    expect(text).toContain('Respuesta completa de la revisión.');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('shows a safe alert and returns to the menu after a technical failure', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockRejectedValue(new Error('secret provider details')),
    } as unknown as SystemPromptUseCase;

    const menuPromise = runMenu({
      input,
      output,
      systemPromptUseCase: useCase,
      selector: createSelector(),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('3\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('No se pudo ejecutar System Prompt.');
    expect(text).not.toContain('secret provider details');
  });
});
