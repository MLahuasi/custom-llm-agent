import type {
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
import type {
  DevAssistantCliResult,
  DevAssistantMenuRunner,
} from './dev-assistant.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies for running the Dev Assistant menu option. */
export interface DevAssistantItemDependencies {
  readonly run?: DevAssistantMenuRunner;
  readonly selector?: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly output: Writable;
  readonly printSessionUsage: () => void;
}

/** Runs Dev Assistant and reports whether it closed the shared menu session.
 *
 * @param dependencies Runner and explicit shared menu resources.
 * @returns Dev Assistant result, or null when its runner is unavailable.
 */
export async function runDevAssistantItem(
  dependencies: DevAssistantItemDependencies,
): Promise<DevAssistantCliResult | null> {
  const { run, selector, limiter, tracker, output } = dependencies;
  if (!run || !selector || !limiter || !tracker) {
    output.write(`${cliOperationUnavailableMessage('Dev Assistant')}\n`);
    return null;
  }

  try {
    const result = await run({
      selector,
      readline: dependencies.readline,
      limiter,
      tracker,
      output,
    });
    if (result.status !== 'closed') dependencies.printSessionUsage();
    return result;
  } catch (error: unknown) {
    handleError(error);
    output.write(`${cliOperationFailedMessage('Dev Assistant')}\n`);
    if (error instanceof AppError) output.write(`Código: ${error.code}\n`);
    return null;
  }
}
