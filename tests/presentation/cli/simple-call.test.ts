import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LlmSelectorService,
  SimpleCallUseCase,
  type GuardrailsService,
  type LlmCatalogReader,
  type LlmClient,
  type LlmClientFactory,
  type LlmResponse,
} from '../../../src/application/index.js';
import {
  SimpleCallCliInteraction,
  runMenu,
  writeSimpleCallResult,
} from '../../../src/presentation/index.js';

/** Creates a minimal readline double for interaction adapter tests. */
function createReadline(answers: string[]): {
  question: ReturnType<typeof vi.fn>;
} {
  return {
    question: vi.fn().mockImplementation(async () => answers.shift() ?? ''),
  };
}

/** Creates one normalized response for CLI presentation tests. */
function createResponse(): LlmResponse {
  return {
    text: 'Respuesta completa del proveedor.',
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

/** Creates a catalog with one enabled chat model. */
function createCatalog(): LlmCatalogReader {
  return {
    listActiveModels: () => [{
      provider: 'openai',
      model: 'test-model',
      type: 'chat',
      inputPricePerMillion: null,
      outputPricePerMillion: null,
      toolCalling: false,
      isActive: true,
      updatedAt: '2026-12-10T00:00:00.000Z',
    }],
    findActiveModel: () => undefined,
    getPrice: () => undefined,
  };
}

describe('Simple Call CLI', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('retries blank questions and returns the first non-empty question', async () => {
    const output = new PassThrough();
    const readline = createReadline(['   ', '  ¿Qué es TypeScript?  ']);
    const interaction = new SimpleCallCliInteraction({
      selector: {} as LlmSelectorService,
      readline: readline as never,
      output,
    });

    const question = await interaction.askQuestion();
    const text = output.read()?.toString() ?? '';

    expect(question).toBe('¿Qué es TypeScript?');
    expect(readline.question).toHaveBeenCalledTimes(2);
    expect(readline.question).toHaveBeenNthCalledWith(
      1,
      '\nIngresa tu pregunta: ',
    );
    expect(readline.question).toHaveBeenNthCalledWith(
      2,
      'Ingresa tu pregunta: ',
    );
    expect(text).toContain('Debe ingresar una pregunta.');
  });

  it('colors the question prompt green in terminal output', async () => {
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const readline = createReadline(['pregunta']);
    const interaction = new SimpleCallCliInteraction({
      selector: {} as LlmSelectorService,
      readline: readline as never,
      output,
    });

    await interaction.askQuestion();

    expect(readline.question).toHaveBeenCalledWith(
      '\n\u001B[32mIngresa tu pregunta:\u001B[0m ',
    );
  });

  it('renders the agent response without repeating the question and includes metrics', () => {
    const lines: string[] = [];
    const longQuestion = 'x'.repeat(130);

    writeSimpleCallResult({
      status: 'completed',
      sanitizedQuestion: longQuestion,
      response: createResponse(),
    }, (message) => lines.push(message));

    const text = lines.join('');
    expect(text).toContain('Respuesta completa del proveedor.');
    expect(text).not.toContain('║    Simple Call LLM    ║');
    expect(text).not.toContain('Enviando pregunta');
    expect(text).toContain('Agente: Respuesta completa del proveedor.');
    expect(text).not.toContain('Pregunta:');
    expect(text).not.toContain(longQuestion);
    expect(text).not.toContain('\u001B[');
    expect(text).toContain('🏢 Proveedor: openai');
    expect(text).toContain('🤖 Modelo: test-model');
    expect(text).toContain('📡 Requests físicos: 1');
    expect(text).toContain('🧾 Tokens Entrada: 4');
    expect(text).toContain('🧾 Tokens Salida: 6');
    expect(text).not.toContain('...');
  });

  it('colors the agent label red in terminal output', () => {
    const lines: string[] = [];

    writeSimpleCallResult({
      status: 'completed',
      sanitizedQuestion: 'pregunta privada',
      response: createResponse(),
    }, (message) => lines.push(message), true);

    const text = lines.join('');
    expect(text).toContain('\u001B[31mAgente:\u001B[0m');
    expect(text).not.toContain('pregunta privada');
  });

  it('states that no LLM call occurred after a Guardrails rejection', () => {
    const lines: string[] = [];

    writeSimpleCallResult({
      status: 'rejected',
      guardrail: {
        safe: false,
        sanitized: 'pregunta bloqueada',
        code: 'PROMPT_INJECTION_DETECTED',
        patternId: 'es.act-as-role',
        reason: 'Prompt rechazado.',
      },
    }, (message) => lines.push(message));

    expect(lines.join('')).toContain('No se realizó ninguna llamada LLM.');
  });

  it('executes Simple Call from menu option 2 and returns to the menu', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'configured');
    const input = new PassThrough();
    const output = new PassThrough();
    const guardrails = {
      checkInput: vi.fn().mockReturnValue({
        safe: true,
        sanitized: '¿Qué es TypeScript?',
      }),
    } as unknown as GuardrailsService;
    const client: LlmClient = {
      ask: vi.fn().mockResolvedValue(createResponse()),
      stream: vi.fn(),
    };
    const factory = {
      create: vi.fn().mockReturnValue(client),
    } as unknown as LlmClientFactory;
    const useCase = new SimpleCallUseCase(guardrails, factory);
    const selector = new LlmSelectorService(createCatalog());

    const menuPromise = runMenu({ input, output, simpleCallUseCase: useCase, selector });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('¿Qué es TypeScript?\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('💬 Pregunta libre, sin prompt especializado.');
    expect(text).not.toContain('Simple Call LLM');
    expect(text).toContain('Respuesta completa del proveedor.');
    expect(text).toContain('Agente: Respuesta completa del proveedor.');
    expect(text).toContain('Ingresa tu pregunta:');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
    expect(client.ask).toHaveBeenCalledWith({ prompt: '¿Qué es TypeScript?' });
  });

  it('shows a safe alert when Simple Call fails technically', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const useCase = {
      execute: vi.fn().mockRejectedValue(new Error('secret provider details')),
    } as unknown as SimpleCallUseCase;

    const menuPromise = runMenu({
      input,
      output,
      simpleCallUseCase: useCase,
      selector: {} as LlmSelectorService,
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await menuPromise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('No se pudo ejecutar Simple Call.');
    expect(text).not.toContain('secret provider details');
  });
});
