import type { SimpleCallUseCase, LlmSelectorService } from '../../../../application/index.js';
import {
  AppError,
  cliOperationFailedMessage,
  cliOperationUnavailableMessage,
  handleError,
} from '../../../../shared/index.js';
import { SimpleCallCliInteraction, writeSimpleCallResult } from './simple-call.js';

/** Dependencies for running the Simple Call menu option. */
export interface SimpleCallItemDependencies {
  readonly useCase?: SimpleCallUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ConstructorParameters<typeof SimpleCallCliInteraction>[0]['readline'];
  readonly output: ConstructorParameters<typeof SimpleCallCliInteraction>[0]['output'];
  readonly isTTY: boolean;
  readonly printSessionUsage: () => void;
}

/** Executes Simple Call and presents its result or recoverable error.
 *
 * @param dependencies Explicit use case, selector, and shared menu resources.
 */
export async function runSimpleCallItem(
  dependencies: SimpleCallItemDependencies,
): Promise<void> {
  const { useCase, selector, output } = dependencies;
  if (!useCase || !selector) {
    output?.write(`${cliOperationUnavailableMessage('Simple Call')}\n`);
    return;
  }

  try {
    const interaction = new SimpleCallCliInteraction({
      selector,
      readline: dependencies.readline,
      output,
    });
    const result = await useCase.execute(interaction);
    writeSimpleCallResult(result, (message) => output?.write(message), dependencies.isTTY);
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output?.write(`⚠️ ${cliOperationFailedMessage('Simple Call')}\n`);
    if (error instanceof AppError) output?.write(`Código: ${error.code}\n`);
  }
}
