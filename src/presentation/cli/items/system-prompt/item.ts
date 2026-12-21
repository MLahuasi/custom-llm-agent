import type { LlmSelectorService, SystemPromptUseCase } from '../../../../application/index.js';
import {
  AppError,
  cliOperationUnavailableMessage,
  cliOperationFailedMessage,
  handleError,
} from '../../../../shared/index.js';
import { SystemPromptCliInteraction, writeSystemPromptResult } from './system-prompt.js';

/** Dependencies for running the System Prompt menu option. */
export interface SystemPromptItemDependencies {
  readonly useCase?: SystemPromptUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ConstructorParameters<typeof SystemPromptCliInteraction>[0]['readline'];
  readonly output: ConstructorParameters<typeof SystemPromptCliInteraction>[0]['output'];
  readonly isTTY: boolean;
  readonly printSessionUsage: () => void;
}

/** Executes System Prompt and presents its result or recoverable error.
 *
 * @param dependencies Explicit use case, selector, and shared menu resources.
 */
export async function runSystemPromptItem(
  dependencies: SystemPromptItemDependencies,
): Promise<void> {
  const { useCase, selector, output } = dependencies;
  if (!useCase || !selector) {
    output?.write(`${cliOperationUnavailableMessage('System Prompt')}\n`);
    return;
  }

  try {
    const interaction = new SystemPromptCliInteraction({
      selector,
      readline: dependencies.readline,
      output,
    });
    const result = await useCase.execute(interaction);
    writeSystemPromptResult(result, (message) => output?.write(message), dependencies.isTTY);
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output?.write(`⚠️ ${cliOperationFailedMessage('System Prompt')}\n`);
    if (error instanceof AppError) output?.write(`Código: ${error.code}\n`);
  }
}
