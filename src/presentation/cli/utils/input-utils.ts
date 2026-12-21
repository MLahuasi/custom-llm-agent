import type { Interface as ReadlineInterface } from 'node:readline/promises';

/** Readline closure observation installed for one CLI flow. */
export interface ReadlineCloseWatcher {
  readonly closedPromise: Promise<void>;
  /** Returns whether the observed readline interface has closed. */
  isClosed(): boolean;
  /** Removes only listeners installed by this watcher. */
  dispose(): void;
}

/** Observes readline closure and maps Ctrl+C to interface closure.
 *
 * @param readline Interface whose close and SIGINT events are observed.
 * @returns Closure state and listener cleanup without taking ownership of readline.
 */
export function watchReadlineClose(
  readline: ReadlineInterface,
): ReadlineCloseWatcher {
  let closed = false;
  let resolveClosed: (() => void) | undefined;
  const closedPromise = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });

  const handleClose = (): void => {
    closed = true;
    resolveClosed?.();
  };
  const handleSigint = (): void => {
    // Closing the shared interface makes Ctrl+C follow the normal cancellation path.
    readline.close();
  };

  readline.once('close', handleClose);
  readline.on('SIGINT', handleSigint);

  return {
    closedPromise,
    isClosed: () => closed,
    dispose: () => {
      readline.removeListener('SIGINT', handleSigint);
      readline.removeListener('close', handleClose);
    },
  };
}

/** Reads one line unless readline closes before a pending answer arrives.
 *
 * @param readline Interface used for the question.
 * @param closedPromise Promise resolved by the matching close watcher.
 * @param prompt Text displayed before input is read.
 * @returns The raw answer, or null when readline closes first.
 */
export async function readlineQuestion(
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  prompt: string,
): Promise<string | null> {
  return Promise.race([
    readline.question(prompt),
    closedPromise.then(
      () =>
        new Promise<null>((resolve) => {
          // Let a line already received resolve before treating closure as cancellation.
          setImmediate(() => resolve(null));
        }),
    ),
  ]);
}

/** Reads one line and treats readline failures as a cancelled interaction.
 *
 * @param readline Interface used for the question.
 * @param prompt Text displayed before input is read.
 * @returns The raw answer, or null when readline rejects the question.
 */
export async function readlineQuestionOrNull(
  readline: ReadlineInterface,
  prompt: string,
): Promise<string | null> {
  try {
    return await readline.question(prompt);
  } catch {
    return null;
  }
}
