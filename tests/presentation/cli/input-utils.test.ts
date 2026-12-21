import { createInterface } from 'node:readline/promises';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import {
  readlineQuestion,
  readlineQuestionOrNull,
  watchReadlineClose,
} from '../../../src/presentation/cli/utils/index.js';

describe('CLI input utilities', () => {
  it('returns null when EOF closes readline during a pending question', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const closeWatcher = watchReadlineClose(readline);
    const answer = readlineQuestion(
      readline,
      closeWatcher.closedPromise,
      'Pregunta: ',
    );

    input.end();
    await expect(answer).resolves.toBeNull();
    expect(closeWatcher.isClosed()).toBe(true);

    closeWatcher.dispose();
    readline.close();
  });

  it('maps Ctrl+C to closure without taking readline ownership', async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const closeSpy = vi.spyOn(readline, 'close');
    const closeWatcher = watchReadlineClose(readline);
    const answer = readlineQuestion(
      readline,
      closeWatcher.closedPromise,
      'Pregunta: ',
    );

    readline.emit('SIGINT');
    await expect(answer).resolves.toBeNull();
    expect(closeWatcher.isClosed()).toBe(true);
    expect(closeSpy).toHaveBeenCalledTimes(1);

    closeWatcher.dispose();
    readline.close();
  });

  it('removes its event listeners without closing an injected interface', () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const readline = createInterface({ input, output });
    const closeSpy = vi.spyOn(readline, 'close');
    const closeWatcher = watchReadlineClose(readline);

    closeWatcher.dispose();

    expect(closeSpy).not.toHaveBeenCalled();
    expect(readline.listenerCount('SIGINT')).toBe(0);
    readline.close();
  });

  it('treats a rejected optional question as cancellation', async () => {
    const question = vi.fn().mockRejectedValue(new Error('closed'));
    const readline = { question } as never;

    await expect(
      readlineQuestionOrNull(readline, 'Pregunta: '),
    ).resolves.toBeNull();
    expect(question).toHaveBeenCalledWith('Pregunta: ');
  });
});
