import {
  createInterface,
  type Interface as ReadlineInterface,
} from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';
import type {
  LlmSelection,
  LlmSelectorService,
} from '../../application/index.js';

/** Dependencies used to render one independent LLM selection flow. */
export interface LlmSelectorDependencies {
  readonly selector: LlmSelectorService;
  readonly input?: Readable;
  readonly output?: Writable;
  readonly readline?: ReadlineInterface;
}

/** Runs the provider and model selection flow without creating an LLM client.
 *
 * @param dependencies Selector service and optional input/output dependencies.
 * @returns Selected provider and model, or null when the flow is cancelled.
 */
export async function runLlmSelector(
  dependencies: LlmSelectorDependencies,
): Promise<LlmSelection | null> {
  const output = dependencies.output ?? process.stdout;
  const ownsReadline = dependencies.readline === undefined;
  const readline =
    dependencies.readline ??
    createInterface({
      input: dependencies.input ?? process.stdin,
      output,
    });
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
    // Closing readline turns Ctrl+C into the same cancellation result as EOF.
    readline.close();
  };

  readline.once('close', handleClose);
  readline.on('SIGINT', handleSigint);

  try {
    // Ask for a provider first so the model list can be narrowed deterministically.
    const provider = await chooseProvider(
      dependencies.selector,
      readline,
      closedPromise,
      output,
    );
    if (provider === null || closed) {
      return null;
    }

    // Ask for a model belonging to the selected provider.
    const model = await chooseModel(
      dependencies.selector,
      provider,
      readline,
      closedPromise,
      output,
    );
    if (model === null || closed) {
      return null;
    }

    return { provider, model };
  } finally {
    readline.removeListener('SIGINT', handleSigint);
    readline.removeListener('close', handleClose);

    // Leave an injected interface under the caller's lifecycle control.
    if (ownsReadline) {
      readline.close();
    }
  }
}

/** Prompts for one provider from the selector service.
 *
 * @param selector Service exposing enabled provider options.
 * @param readline Readline interface used for input.
 * @param closedPromise Promise resolved when the interface closes.
 * @param output Stream receiving rendered options and messages.
 * @returns Selected provider, or null when cancelled or unavailable.
 */
async function chooseProvider(
  selector: LlmSelectorService,
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  const providers = selector.listAvailableProviders();
  if (providers.length === 0) {
    output.write('No hay proveedores LLM habilitados.\n');
    return null;
  }

  return chooseOption(
    'Selecciona un proveedor:',
    providers,
    readline,
    closedPromise,
    output,
  );
}

/** Prompts for one model belonging to a selected provider.
 *
 * @param selector Service exposing active models for a provider.
 * @param provider Selected provider identifier.
 * @param readline Readline interface used for input.
 * @param closedPromise Promise resolved when the interface closes.
 * @param output Stream receiving rendered options and messages.
 * @returns Selected model, or null when cancelled or unavailable.
 */
async function chooseModel(
  selector: LlmSelectorService,
  provider: string,
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  const models = selector.listAvailableModels(provider);
  if (models.length === 0) {
    output.write('No hay modelos activos para el proveedor seleccionado.\n');
    return null;
  }

  return chooseOption(
    'Selecciona un modelo:',
    models,
    readline,
    closedPromise,
    output,
  );
}

/** Renders numbered options and reads a valid selection or cancellation.
 *
 * @param title Prompt heading shown before the options.
 * @param options Ordered option labels.
 * @param readline Readline interface used for input.
 * @param closedPromise Promise resolved when the interface closes.
 * @param output Stream receiving rendered options and messages.
 * @returns Selected option, or null when cancelled or the interface closes.
 */
async function chooseOption(
  title: string,
  options: readonly string[],
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  // Render the stable list on every retry so invalid input does not alter ordering.
  output.write(`\n${title}\n`);
  options.forEach((option, index) => {
    output.write(`${index + 1}. ${option}\n`);
  });
  output.write('0. Cancelar\n');

  while (true) {
    const answer = await askQuestion(readline, closedPromise, 'Opción: ');
    if (answer === null || answer === '0') {
      return null;
    }

    const optionIndex = Number.parseInt(answer, 10) - 1;
    if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < options.length) {
      return options[optionIndex] ?? null;
    }

    output.write('Opción inválida. Inténtalo nuevamente.\n');
  }
}

/** Reads one answer while observing interface closure.
 *
 * @param readline Readline interface used for input.
 * @param closedPromise Promise resolved when readline closes.
 * @param prompt Text displayed before waiting for input.
 * @returns The trimmed answer, or null when the interface closes.
 */
async function askQuestion(
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  prompt: string,
): Promise<string | null> {
  try {
    const answer = await Promise.race([
      readline.question(prompt),
      closedPromise.then(
        () =>
          new Promise<null>((resolve) => {
            // Let a line already received resolve before treating EOF as cancellation.
            setImmediate(() => resolve(null));
          }),
      ),
    ]);

    return answer === null ? null : answer.trim();
  } catch {
    // Readline errors are treated as cancellation so callers can return to their menu.
    return null;
  }
}
