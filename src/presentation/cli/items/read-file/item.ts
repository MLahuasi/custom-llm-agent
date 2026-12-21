import type { LlmSelectorService, ReadFileUseCase } from '../../../../application/index.js';
import { handleError, cliOperationUnavailableMessage } from '../../../../shared/index.js';
import { ReadFileCliInteraction, writeReadFileError, writeReadFileResult } from './read-file.js';

/** Dependencies for running the Read File menu option. */
export interface ReadFileItemDependencies {
  readonly useCase?: ReadFileUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ConstructorParameters<typeof ReadFileCliInteraction>[0]['readline'];
  readonly output: ConstructorParameters<typeof ReadFileCliInteraction>[0]['output'];
  readonly isTTY: boolean;
  readonly printSessionUsage: () => void;
}

/** Executes Read File and preserves streamed output if an error occurs.
 *
 * @param dependencies Explicit use case, selector, and shared menu resources.
 */
export async function runReadFileItem(
  dependencies: ReadFileItemDependencies,
): Promise<void> {
  const { useCase, selector, output } = dependencies;
  if (!useCase || !selector) {
    output?.write(`${cliOperationUnavailableMessage('Read File')}\n`);
    return;
  }
  try {
    const interaction = new ReadFileCliInteraction({
      selector,
      readline: dependencies.readline,
      output,
    });
    const result = await useCase.execute(interaction);
    writeReadFileResult(result, (message) => output?.write(message), dependencies.isTTY);
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    writeReadFileError((message) => output?.write(message), error);
  }
}
