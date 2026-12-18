import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { runLlmSelector } from '../../../src/presentation/index.js';

/** Creates a service double with deterministic selector options. */
function createSelector() {
  return {
    listAvailableProviders: vi.fn((type?: string) =>
      type === 'embedding' ? ['openai'] : ['anthropic', 'openai']),
    listAvailableModelOptions: vi.fn((provider: string, type?: string) =>
      type === 'embedding' ? [
        {
          provider,
          model: 'text-embedding-3-small',
          type: 'embedding' as const,
          inputPricePerMillion: 0.02,
          outputPricePerMillion: 0,
          toolCalling: false,
          isActive: true,
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
        {
          provider,
          model: 'text-embedding-3-large',
          type: 'embedding' as const,
          inputPricePerMillion: 0.13,
          outputPricePerMillion: 0,
          toolCalling: false,
          isActive: true,
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
      ] : provider === 'openai'
      ? [
          {
            provider,
            model: 'gpt-mini',
            type: 'chat' as const,
            inputPricePerMillion: 1,
            outputPricePerMillion: 2,
            toolCalling: true,
            isActive: true,
            updatedAt: '2026-12-10T00:00:00.000Z',
          },
          {
            provider,
            model: 'gpt-pro',
            type: 'chat' as const,
            inputPricePerMillion: 3,
            outputPricePerMillion: 4,
            toolCalling: false,
            isActive: true,
            updatedAt: '2026-12-10T00:00:00.000Z',
          },
        ]
      : [{
          provider,
          model: 'claude-sonnet',
          type: 'chat' as const,
          inputPricePerMillion: 2,
          outputPricePerMillion: 3,
          toolCalling: true,
          isActive: true,
          updatedAt: '2026-12-10T00:00:00.000Z',
        }]),
  };
}

describe('CLI LLM selector', () => {
  it('rejects when no provider selection is available', async () => {
    const selector = {
      listAvailableProviders: () => [],
    };

    await expect(runLlmSelector({
      selector: selector as never,
      input: new PassThrough(),
      output: new PassThrough(),
    })).rejects.toMatchObject({ code: 'LLM_SELECTION_UNAVAILABLE' });
  });

  it('returns the selected provider and model in order', async () => {
    const input = new PassThrough();
    const output = Object.assign(new PassThrough(), { isTTY: true });
    const promise = runLlmSelector({
      selector: createSelector() as never,
      input,
      output,
    });

    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');

    await expect(promise).resolves.toEqual({ provider: 'openai', model: 'gpt-mini' });
    const text = output.read()?.toString() ?? '';
    expect(text).toContain(
      `Selecciona un proveedor:\u001B[0m\n\n\u001B[32m1\u001B[0m. anthropic`,
    );
    expect(text).toContain('Selecciona un proveedor:');
    expect(text).toContain(
      `Selecciona un modelo:\u001B[0m\n\n\u001B[32m1\u001B[0m. gpt-mini`,
    );
    expect(text).toContain('anthropic');
    expect(text).toContain('openai');
    expect(text).toContain('\u001B[32m0\u001B[0m. Cancelar\n\nOpción: ');
    expect(text).toContain(
      'gpt-mini \u001B[31m—\u001B[0m entrada: $1.000000/M tokens, salida: $2.000000/M tokens',
    );
    expect(text).toContain('tool_calling=yes');
  });

  it('restricts provider options when an allowlist is configured', async () => {
    const input = new PassThrough();
    const output = Object.assign(new PassThrough(), { isTTY: true });
    const promise = runLlmSelector({
      selector: createSelector() as never,
      input,
      output,
      providerFilter: ['openai'],
    });

    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');

    await expect(promise).resolves.toEqual({ provider: 'openai', model: 'gpt-pro' });
    const text = output.read()?.toString() ?? '';
    expect(text).toContain('\u001B[32m1\u001B[0m. openai');
    expect(text).not.toContain('\u001B[32m1\u001B[0m. anthropic');
  });

  it('passes embedding type through and displays only embedding catalog models', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const selector = createSelector();
    const promise = runLlmSelector({
      selector: selector as never,
      input,
      output,
      providerFilter: ['openai'],
      type: 'embedding',
    });

    input.write('1\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('2\n');

    await expect(promise).resolves.toEqual({
      provider: 'openai',
      model: 'text-embedding-3-large',
    });
    expect(selector.listAvailableProviders).toHaveBeenCalledWith('embedding');
    expect(selector.listAvailableModelOptions).toHaveBeenCalledWith(
      'openai',
      'embedding',
    );
    const rendered = output.read()?.toString() ?? '';
    expect(rendered).toContain('Selecciona un proveedor (embedding):');
    expect(rendered).toContain('Selecciona un modelo (embedding):');
    expect(rendered).toContain('text-embedding-3-small');
    expect(rendered).toContain('text-embedding-3-large');
    expect(rendered).not.toContain('gpt-mini');
    expect(rendered).not.toContain('\u001B[');
  });

  it('returns null when the user cancels', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runLlmSelector({
      selector: createSelector() as never,
      input,
      output,
    });

    input.write('0\n');

    await expect(promise).resolves.toBeNull();
  });
});
