import type {
  ChatUseCase,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from '../../../../application/index.js';
import {
  AppError,
  cliOperationFailedMessage,
  cliOperationUnavailableMessage,
  handleError,
} from '../../../../shared/index.js';
import { ChatCliInteraction } from './chat.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies for running the Chat menu option. */
export interface ChatItemDependencies {
  readonly useCase?: ChatUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly output: Writable;
  readonly printSessionUsage: () => void;
}

/** Runs Chat and indicates whether its session closed the shared menu.
 *
 * @param dependencies Explicit application services and shared CLI resources.
 * @returns Whether the shared readline interface was closed by the flow.
 */
export async function runChatItem(
  dependencies: ChatItemDependencies,
): Promise<boolean> {
  const { useCase, selector, limiter, tracker, output } = dependencies;
  if (!useCase || !selector || !limiter || !tracker) {
    output.write(`${cliOperationUnavailableMessage('Chat')}\n`);
    return false;
  }

  try {
    const interaction = new ChatCliInteraction({
      selector,
      readline: dependencies.readline,
      limiter,
      tracker,
      output,
    });
    const result = await useCase.execute(interaction);
    if (result.status === 'closed') return true;
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output.write(`⚠️ ${cliOperationFailedMessage('Chat')}\n`);
    if (error instanceof AppError) output.write(`Código: ${error.code}\n`);
  }
  return false;
}
