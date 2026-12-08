import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { runLlmSelector } from '../../../src/presentation/index.js';

/** Creates a service double with deterministic selector options. */
function createSelector() {
  return {
    listAvailableProviders: () => ['anthropic', 'openai'],
    listAvailableModels: (provider: string) =>
      provider === 'openai' ? ['gpt-mini', 'gpt-pro'] : ['claude-sonnet'],
  };
}

describe('CLI LLM selector', () => {
  it('returns the selected provider and model in order', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = runLlmSelector({
      selector: createSelector() as never,
      input,
      output,
    });

    input.write('2\n');
    await new Promise<void>((resolve) => setImmediate(resolve));
    input.write('1\n');

    await expect(promise).resolves.toEqual({ provider: 'openai', model: 'gpt-mini' });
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
