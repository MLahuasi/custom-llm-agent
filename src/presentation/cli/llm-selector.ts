import {
  createInterface,
  type Interface as ReadlineInterface,
} from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';

const ANSI_RESET = '\u001B[0m';
const ANSI_ORANGE = '\u001B[38;5;208m';
const ANSI_GREEN = '\u001B[32m';
const ANSI_RED = '\u001B[31m';
import type {
  LlmCatalogModel,
  LlmCatalogModelType,
  LlmSelection,
  LlmSelectorService,
} from '../../application/index.js';
import {
  cliInvalidOptionMessage,
  selectionUnavailableError,
} from '../../shared/index.js';

/** Dependencies used to render one independent LLM selection flow. */
export interface LlmSelectorDependencies {
  readonly selector: LlmSelectorService;
  readonly input?: Readable;
  readonly output?: Writable;
  readonly readline?: ReadlineInterface;
  /** Optional allowlist restricting providers shown in this selection flow. */
  readonly providerFilter?: readonly string[];
  /** Catalog model type to show; defaults to chat. */
  readonly type?: LlmCatalogModelType;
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
      dependencies.providerFilter,
      dependencies.type,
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
      dependencies.type,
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
  providerFilter: readonly string[] | undefined,
  type: LlmCatalogModelType | undefined,
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  const allowedProviders = providerFilter === undefined
    ? undefined
    : new Set(providerFilter);
  const providers = selector
    .listAvailableProviders(type)
    .filter((provider) => allowedProviders === undefined || allowedProviders.has(provider));
  if (providers.length === 0) {
    throw selectionUnavailableError();
  }

  return chooseOption(
    type === 'embedding'
      ? 'Selecciona un proveedor (embedding):'
      : 'Selecciona un proveedor:',
    providers.map((provider) => ({ value: provider, label: provider })),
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
  type: LlmCatalogModelType | undefined,
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  const models = selector.listAvailableModelOptions(provider, type);
  if (models.length === 0) {
    throw selectionUnavailableError();
  }

  return chooseOption(
    type === 'embedding'
      ? 'Selecciona un modelo (embedding):'
      : 'Selecciona un modelo:',
    models.map((model) => ({
      value: model.model,
      label: formatModelOption(model),
    })),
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
  options: readonly SelectorOption[],
  readline: ReadlineInterface,
  closedPromise: Promise<void>,
  output: Writable,
): Promise<string | null> {
  // Render the stable list on every retry so invalid input does not alter ordering.
  output.write(`\n${ANSI_ORANGE}${title}${ANSI_RESET}\n\n`);
  options.forEach((option, index) => {
    output.write(`${ANSI_GREEN}${index + 1}${ANSI_RESET}. ${option.label}\n`);
  });
  output.write(`${ANSI_GREEN}0${ANSI_RESET}. Cancelar\n\n`);

  while (true) {
    const answer = await askQuestion(readline, closedPromise, 'Opción: ');
    if (answer === null || answer === '0') {
      return null;
    }

    const optionIndex = Number.parseInt(answer, 10) - 1;
    if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < options.length) {
      return options[optionIndex]?.value ?? null;
    }

    output.write(`${cliInvalidOptionMessage()}\n`);
  }
}

/** Option rendered by the provider and model selector. */
interface SelectorOption {
  value: string;
  label: string;
}

/** Formats one model and its catalog prices for CLI selection.
 *
 * @param model Active chat model with catalog prices.
 * @returns Human-readable model label with prices and tool-calling capability.
 */
function formatModelOption(model: LlmCatalogModel): string {
  return `${model.model} ${ANSI_RED}—${ANSI_RESET} entrada: ${formatPrice(model.inputPricePerMillion)}, ` +
    `salida: ${formatPrice(model.outputPricePerMillion)}, ` +
    `tool_calling=${model.toolCalling ? 'yes' : 'no'}`;
}

/** Formats a catalog price per million tokens.
 *
 * @param price Price to display, or null when the catalog has no value.
 * @returns Price label or N/D for an unknown price.
 */
function formatPrice(price: number | null): string {
  return price === null ? 'N/D' : `$${price.toFixed(6)}/M tokens`;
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
