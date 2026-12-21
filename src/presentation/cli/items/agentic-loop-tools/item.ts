import type {
  AgenticLoopUseCase,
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
import { AgenticLoopCliInteraction } from './agentic-loop.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies for running Agentic Loop with tools. */
export interface AgenticLoopToolsItemDependencies {
  readonly useCase?: AgenticLoopUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly output: Writable;
  readonly printSessionUsage: () => void;
}

/** Runs Agentic Loop with tools without taking ownership of readline.
 *
 * @param dependencies Explicit application services and shared CLI resources.
 * @returns Whether the shared readline interface was closed by the flow.
 */
export async function runAgenticLoopToolsItem(
  dependencies: AgenticLoopToolsItemDependencies,
): Promise<boolean> {
  const { useCase, selector, limiter, tracker, output } = dependencies;
  if (!useCase || !selector || !limiter || !tracker) {
    output.write(`${cliOperationUnavailableMessage('Agentic Loop with tools')}\n`);
    return false;
  }

  try {
    const interaction = new AgenticLoopCliInteraction({
      selector,
      readline: dependencies.readline,
      limiter,
      tracker,
      output,
    });
    const result = await useCase.execute(interaction);
    if (result.status === 'closed') return true;
    if (result.status === 'exited') dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output.write(`${cliOperationFailedMessage('Agentic Loop with tools')}\n`);
    if (error instanceof AppError) output.write(`Código: ${error.code}\n`);
  }
  return false;
}
