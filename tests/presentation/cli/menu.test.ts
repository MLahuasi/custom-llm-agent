import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  GuardrailsService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  getGuardrailsConfig,
} from '../../../src/application/index.js';
import { MENU_OPTIONS, runMenu } from '../../../src/presentation/index.js';

const emptyCatalog = { getPrice: () => undefined };

describe('CLI menu', () => {
  it('places Guardrails first and preserves the catalog maintenance position', () => {
    expect(MENU_OPTIONS).toEqual([
      { value: '1', label: 'Security - Guardrails' },
      { value: '2', label: 'Simple Call' },
      { value: '3', label: 'System Prompt' },
      { value: '4', label: 'Streaming Response' },
      { value: '5', label: 'Chat' },
      { value: '6', label: 'Read file and call LLM' },
      { value: '7', label: 'Agentic Loop with tools' },
      { value: '8', label: 'Agentic Loop with RAG' },
      { value: '9', label: 'Agentic Loop' },
      { value: '10', label: 'Orchestrate Llms' },
      { value: '11', label: 'Mantenimiento: catálogo LLM' },
    ]);
  });

  it('navigates to a provisional option and returns with Enter', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('3\n\n0\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('3. System Prompt');
    expect(text).toContain('Caso seleccionado: System Prompt');
    expect(text).toContain('0. Salir');
  });

  it('continues after an invalid option and exits on EOF', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({ input, output });

    input.end('invalid\n');
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Opción inválida. Inténtalo nuevamente.');
    expect(text).toContain('0. Salir');
  });

  it('prints zeroed shared usage after returning from an option', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runMenu({
      input,
      output,
      guardrails: new GuardrailsService(getGuardrailsConfig()),
      limiter: new LlmUsageLimiterService({ maxRequests: 20, windowMs: 600_000 }),
      tracker: new LlmUsageTrackerService(emptyCatalog),
    });

    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('\n0\n');
    input.end();
    await promise;

    const text = output.read()?.toString() ?? '';
    expect(text).toContain('Session requests: 0');
    expect(text).toContain('Input tokens: 0');
    expect(text).toContain('Estimated cost: $0.000000');
  });

});
