import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ChatUseCase,
  AgenticLoopUseCase,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  type LlmSelectorService,
  type SimpleCallInteractionPort,
  type SimpleCallUseCase,
} from '../../../src/application/index.js';
import { MENU_OPTIONS, runMenu } from '../../../src/presentation/index.js';
import * as displayUtils from '../../../src/presentation/cli/display-utils.js';

const emptyCatalog = {
  listActiveModels: () => [],
  findActiveModel: () => undefined,
  getPrice: () => undefined,
};

describe('CLI menu', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves options 1–10 and places Dev Assistant and catalog maintenance at 11 and 12', () => {
    expect(MENU_OPTIONS).toEqual([
      {
        value: '1',
        label: 'Security - Guardrails',
        description: '🛡️ Validar prompts y ejecutar ejemplos de Guardrails.',
      },
      {
        value: '2',
        label: 'Simple Call',
        description:
          '💬 Pregunta libre, sin prompt especializado. La respuesta depende del LLM y modelo seleccionados.',
      },
      {
        value: '3',
        label: 'System Prompt',
        description:
          '🧠 Code review sénior: busca bugs, riesgos de seguridad y mejoras relevantes. La respuesta depende del LLM y modelo seleccionados.',
      },
      {
        value: '4',
        label: 'Streaming Response',
        description:
          '⚡ Asistente de documentación técnica, programación y análisis de código; rechaza temas fuera de ese alcance. La respuesta depende del LLM y modelo seleccionados.',
      },
      {
        value: '5',
        label: 'Read file and call LLM',
        description:
          '📄 Code review sénior del archivo: busca bugs, riesgos de seguridad y mejoras relevantes, con respuesta en streaming. El resultado depende del LLM y modelo seleccionados.',
      },
      {
        value: '6',
        label: 'Chat',
        description:
          '💬 Conversación técnica en memoria con respuestas en streaming y comandos de sesión.',
      },
      {
        value: '7',
        label: 'Agentic Loop with tools',
        description:
          '🤖 Agente para analizar las fuentes de esta app. Solo puede explorar y leer archivos dentro de `src/`. Las rutas son relativas a `src/`.',
      },
      {
        value: '8',
        label: 'Agentic Loop with RAG',
        description:
          '📚 Conversa con documentación local mediante búsqueda semántica y respuestas con fuentes. Usa embeddings de OpenAI, selecciona un modelo de chat y ejecuta /ingest para indexar los documentos de muestra.',
      },
      {
        value: '9',
        label: 'Agentic Loop',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '10',
        label: 'Orchestrate Llms',
        description:
          '🧭 Compara modelos, evalúa respuestas automáticamente y enruta solicitudes por categoría.',
      },
      {
        value: '11',
        label: 'Dev Assistant',
        description: '🧰 Asistente de desarrollo con exploración de código, documentación e issues locales.',
      },
      {
        value: '12',
        label: 'Mantenimiento: catálogo LLM',
        description: '📦 Previsualizar e importar el catálogo LLM desde CSV.',
      },
    ]);
  });

  it('runs Dev Assistant from option 11 with the shared menu dependencies', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const selector = {} as LlmSelectorService;
    const limiter = new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 });
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const runDevAssistant = vi.fn().mockResolvedValue({ status: 'returned' });
    const promise = runMenu({
      input,
      output,
      selector,
      limiter,
      tracker,
      runDevAssistant,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('11\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    expect(runDevAssistant).toHaveBeenCalledTimes(1);
    expect(runDevAssistant.mock.calls[0]?.[0]).toMatchObject({
      selector,
      limiter,
      tracker,
      output,
    });
    expect(runDevAssistant.mock.calls[0]?.[0].readline).toBeDefined();
  });

  it('navigates to a provisional option and returns with Enter', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('3\n\n0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('\u001B[32m3\u001B[0m. System Prompt');
    expect(text).toContain('La respuesta depende del LLM y modelo seleccionados.');
    expect(text).toContain('\u001B[35m╔');
    expect(text).toContain('Caso seleccionado: System Prompt');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('characterizes ANSI output on non-TTY streams before the approved TTY-only correction', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    // This records the current behavior; the approved TTY-only change will update it.
    expect(text).toContain('\u001B[32m1\u001B[0m. Security - Guardrails');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('opens the Orchestrate LLMs sub-menu and returns to the main menu', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const selector = {
      listAvailableProviders: () => ['openai'],
      listAvailableModelOptions: () => [],
    } as unknown as LlmSelectorService;
    const useCase = { execute: vi.fn() };
    const promise = runMenu({
      input,
      output,
      selector,
      limiter: new LlmUsageLimiterService({
        maxRequests: 10,
        windowMs: 600_000,
      }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
      comparisonUseCase: useCase as never,
      evaluationUseCase: useCase as never,
      dynamicSelectionUseCase: useCase as never,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('10\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('4\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Orchestrate LLMs');
    expect(text).toContain('\u001B[32m1\u001B[0m. Comparación de modelos');
    expect(text).toContain('\u001B[32m2\u001B[0m. Evaluación automática');
    expect(text).toContain('\u001B[32m3\u001B[0m. Selección dinámica de modelos');
    expect(text).toContain('\u001B[32m4\u001B[0m. Volver');
  });

  it('shows a friendly headed intro and only supported commands for each Orchestrate use case', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const selector = {
      listAvailableProviders: () => ['openai'],
      listAvailableModelOptions: () => [],
    } as unknown as LlmSelectorService;
    const comparisonUseCase = {
      execute: vi.fn().mockResolvedValue({
        status: 'completed',
        question: '',
        competitors: [],
        ranking: null,
        completedCalls: [],
      }),
    };
    const sessionUseCase = { execute: vi.fn().mockResolvedValue({ status: 'completed' }) };
    const promise = runMenu({
      input,
      output,
      selector,
      limiter: new LlmUsageLimiterService({ maxRequests: 10, windowMs: 600_000 }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
      comparisonUseCase: comparisonUseCase as never,
      evaluationUseCase: sessionUseCase as never,
      dynamicSelectionUseCase: sessionUseCase as never,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('10\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('3\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('4\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain(
      '\u001B[33m╔═══════════════════════════╗\u001B[0m\n' +
        '\u001B[33m║ 1. Comparación de modelos ║\u001B[0m\n' +
        '\u001B[33m╚═══════════════════════════╝\u001B[0m',
    );
    expect(text).toContain('🧪 Genera una pregunta común');
    expect(text).toContain(
      '\u001B[33m╔══════════════════════════╗\u001B[0m\n' +
        '\u001B[33m║ 2. Evaluación automática ║\u001B[0m\n' +
        '\u001B[33m╚══════════════════════════╝\u001B[0m',
    );
    expect(text).toContain('🧙 Conversa con Bilbo');
    expect(text).toContain(
      '\u001B[33m╔══════════════════════════════════╗\u001B[0m\n' +
        '\u001B[33m║ 3. Selección dinámica de modelos ║\u001B[0m\n' +
        '\u001B[33m╚══════════════════════════════════╝\u001B[0m',
    );
    expect(text).toContain('🧭 Un router clasifica cada consulta');
    expect(text).toContain(`${'_'.repeat(50)}\n`);
    expect(text).toContain('\u001B[38;5;208m/usage\u001B[0m: muestra el consumo global');
    expect(text).toContain('\u001B[38;5;208m/exit\u001B[0m o \u001B[38;5;208m/salida\u001B[0m');

    const comparisonIntro = text.slice(text.indexOf('1. Comparación de modelos'));
    const comparisonBody = comparisonIntro.slice(0, comparisonIntro.indexOf('2. Evaluación automática'));
    expect(comparisonBody).not.toContain('Comandos:');
  });

  it('continues after an invalid option and exits on EOF', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('invalid\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Opción inválida. Inténtalo nuevamente.');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('clears a terminal once for a valid choice, but not for invalid input or exit', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    Object.defineProperty(output, 'isTTY', { value: true });
    const clearSpy = vi.spyOn(displayUtils, 'clearTerminal');
    const promise = runMenu({ input, output });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('invalid\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('7\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(text).toContain('Opción inválida. Inténtalo nuevamente.');
    expect(text).toContain('Solo puede explorar y leer archivos dentro de `src/`.');
  });

  it('preserves limiter and tracker totals across consecutive LLM calls', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const limiter = new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 });
    const selector = {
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
    let callCount = 0;
    const simpleCallUseCase = {
      execute: async (interaction: SimpleCallInteractionPort) => {
        const selection = await interaction.selectLlm();
        const question = await interaction.askQuestion();
        if (!selection || !question) {
          return { status: 'cancelled' };
        }

        callCount += 1;
        limiter.consume();
        const usage = {
          provider: selection.provider,
          model: selection.model,
          providerRequests: 1,
          inputTokens: callCount * 10,
          outputTokens: callCount * 5,
        };
        tracker.record(usage);
        return {
          status: 'completed',
          sanitizedQuestion: question,
          response: {
            text: `Respuesta ${callCount}`,
            usage,
            toolsUsed: [],
            toolCallCount: 0,
          },
        };
      },
    } as unknown as SimpleCallUseCase;
    const promise = runMenu({
      input,
      output,
      simpleCallUseCase,
      selector,
      limiter,
      tracker,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('primera\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('segunda\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(callCount).toBe(2);
    expect(tracker.getSummary()).toMatchObject({
      providerRequests: 2,
      inputTokens: 30,
      outputTokens: 15,
    });
    expect(limiter.getStats()).toMatchObject({ used: 2, remaining: 1 });
    expect(text).toContain('Requests sesión: 2');
    expect(text).toContain('Tokens entrada: 30');
    expect(text).toContain('Tokens salida: 15');
    expect(text).toContain('Requests disponibles: 1');
  });

  it('prints zeroed shared usage in the main menu', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({
      input,
      output,
      limiter: new LlmUsageLimiterService({ maxRequests: 20, windowMs: 600_000 }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
    });

    input.write('3\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('\n0\n');
    input.end();
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Requests sesión: 0');
    expect(text).toContain('Tokens entrada: 0');
    expect(text).toContain('Total sesión: $0.000000 USD');
  });

  it('runs Chat from option 6 and returns to the main menu after /exit', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const limiter = new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 });
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const selector = {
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
    const chatUseCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        await interaction.selectLlm();
        interaction.showCommands();
        await interaction.readInput();
        interaction.beginResponse('pregunta');
        interaction.writeChunk('respuesta de Chat');
        interaction.showTurnCommands();
        await interaction.readInput();
        interaction.writeSummary({
          turns: 1,
          providerRequests: 1,
          inputTokens: 4,
          outputTokens: 6,
          toolCallsLastTurn: 0,
          toolsUsedLastTurn: [],
          estimatedContextTokens: 12,
        });
        return { status: 'exited' };
      }),
    } as unknown as ChatUseCase;
    const promise = runMenu({
      input,
      output,
      chatUseCase,
      selector,
      limiter,
      tracker,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('6\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('pregunta\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('/exit\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(chatUseCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('Conversación técnica en memoria');
    expect(text).toContain('/clear: limpia la conversación');
    expect(text).toContain('Comandos: /clear  /stats  /usage  /exit');
    expect(text).toContain('respuesta de Chat');
    expect(text).toContain('Resumen de la conversación');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('runs Agentic Loop with RAG from option 8 using the shared session services', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const limiter = new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 });
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const selector = {
      listAvailableProviders: () => ['anthropic', 'openai'],
      listAvailableModelOptions: (provider: string) => [{
        provider,
        model: provider === 'openai' ? 'gpt-rag' : 'claude',
        type: 'chat',
        inputPricePerMillion: null,
        outputPricePerMillion: null,
        toolCalling: false,
        isActive: true,
        updatedAt: '2026-12-10T00:00:00.000Z',
      }],
    } as unknown as LlmSelectorService;
    const runAgenticLoopRag = vi.fn().mockImplementation(async (interaction) => {
      await interaction.selectLlm();
      interaction.showCommands();
      await interaction.readInput();
      interaction.writeSources([]);
      interaction.writeIngestResult({ documentCount: 3, chunkCount: 7 });
      interaction.writeSummary({
        turns: 0,
        providerRequests: 0,
        inputTokens: 0,
        outputTokens: 0,
        toolCallsLastTurn: 0,
        toolsUsedLastTurn: [],
        estimatedContextTokens: 0,
      });
      return { status: 'exited' };
    });
    const promise = runMenu({
      input,
      output,
      runAgenticLoopRag,
      selector,
      limiter,
      tracker,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('8\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('/exit\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(runAgenticLoopRag).toHaveBeenCalledTimes(1);
    expect(runAgenticLoopRag.mock.calls[0]?.[0].selectLlm).toBeDefined();
    expect(text).toContain('búsqueda semántica y respuestas con fuentes');
    expect(text).toContain('Selecciona un proveedor');
    expect(text).toContain('1. anthropic');
    expect(text).toContain('2. openai');
    expect(text).toContain('Fuentes: no se recuperaron fragmentos documentales.');
    expect(text).toContain('Ingesta RAG completada: 3 documentos, 7 fragmentos indexados.');
    expect(text).toContain('Requests sesión: 0');
  });

  it('returns to the main menu when the Chat selector is cancelled', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const chatUseCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        const selection = await interaction.selectLlm();
        expect(selection).toBeNull();
        return { status: 'cancelled' };
      }),
    } as unknown as ChatUseCase;
    const selector = {
      listAvailableProviders: () => ['openai'],
      listAvailableModelOptions: () => [],
    } as unknown as LlmSelectorService;
    const promise = runMenu({
      input,
      output,
      chatUseCase,
      selector,
      limiter: new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('6\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('0\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(chatUseCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

  it('runs Agentic Loop from option 7 and returns to the menu after /exit', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const limiter = new LlmUsageLimiterService({ maxRequests: 3, windowMs: 600_000 });
    const tracker = new LlmUsageTrackerService(emptyCatalog);
    const selector = {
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
    const agenticLoopUseCase = {
      execute: vi.fn().mockImplementation(async (interaction) => {
        const selection = await interaction.selectLlm();
        expect(selection).toEqual({ provider: 'openai', model: 'test-model' });
        interaction.writeTools([
          { name: 'list_files', description: 'lista', inputSchema: { type: 'object' } },
        ]);
        interaction.showCommands();
        expect(await interaction.readInput()).toBe('/exit');
        interaction.writeSummary({
          turns: 0,
          providerRequests: 0,
          inputTokens: 0,
          outputTokens: 0,
          toolCallsLastTurn: 0,
          toolsUsedLastTurn: [],
          estimatedContextTokens: 0,
        });
        return { status: 'exited' };
      }),
    } as unknown as AgenticLoopUseCase;
    const promise = runMenu({
      input,
      output,
      agenticLoopUseCase,
      selector,
      limiter,
      tracker,
    });

    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('7\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('/exit\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.end('0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(agenticLoopUseCase.execute).toHaveBeenCalledTimes(1);
    expect(text).toContain('Solo puede explorar y leer archivos dentro de `src/`.');
    expect(text).toContain('Selecciona un proveedor:');
    expect(text).toContain('list_files');
    expect(text).toContain('/tools: muestra las herramientas disponibles');
    expect(text).toContain('Resumen de la conversación');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
  });

});
