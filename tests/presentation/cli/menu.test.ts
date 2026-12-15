import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../../src/application/index.js';
import { MENU_OPTIONS, runMenu } from '../../../src/presentation/index.js';

const emptyCatalog = {
  listActiveModels: () => [],
  findActiveModel: () => undefined,
  getPrice: () => undefined,
};

describe('CLI menu', () => {
  it('places Guardrails first and preserves the catalog maintenance position', () => {
    expect(MENU_OPTIONS).toEqual([
      {
        value: '1',
        label: 'Security - Guardrails',
        description: '🛡️ Validar prompts y ejecutar ejemplos de Guardrails.',
      },
      {
        value: '2',
        label: 'Simple Call',
        description: '💬 Enviar una pregunta y mostrar la respuesta completa.',
      },
      {
        value: '3',
        label: 'System Prompt',
        description: '🧠 Revisar código de ejemplo con un system prompt.',
      },
      {
        value: '4',
        label: 'Streaming Response',
        description: '⚡ Responder una pregunta en streaming.',
      },
      {
        value: '5',
        label: 'Read file and call LLM',
        description: '📄 Analizar código fuente y responder en streaming.',
      },
      {
        value: '6',
        label: 'Chat',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '7',
        label: 'Agentic Loop with tools',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '8',
        label: 'Agentic Loop with RAG',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '9',
        label: 'Agentic Loop',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '10',
        label: 'Orchestrate Llms',
        description: '🚧 Opción provisional; funcionalidad pendiente de implementación.',
      },
      {
        value: '11',
        label: 'Mantenimiento: catálogo LLM',
        description: '📦 Previsualizar e importar el catálogo LLM desde CSV.',
      },
    ]);
  });

  it('navigates to a provisional option and returns with Enter', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('3\n\n0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('\u001B[32m3\u001B[0m. System Prompt');
    expect(text).toContain('🧠 Revisar código de ejemplo con un system prompt.');
    expect(text).toContain('\u001B[36m╔');
    expect(text).toContain('Caso seleccionado: System Prompt');
    expect(text).toContain('\u001B[32m0\u001B[0m. Salir');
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

});
