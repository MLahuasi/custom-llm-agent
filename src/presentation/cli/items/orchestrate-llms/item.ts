import type {
  AutomaticEvaluationUseCase,
  ComparisonUseCase,
  DynamicModelSelectionUseCase,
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
import { runOrchestrateLlmMenu } from './orchestrate-llms.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies for running the Orchestrate LLMs menu option. */
export interface OrchestrateLlmItemDependencies {
  readonly comparisonUseCase?: ComparisonUseCase;
  readonly evaluationUseCase?: AutomaticEvaluationUseCase;
  readonly dynamicSelectionUseCase?: DynamicModelSelectionUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly output: Writable;
  readonly printSessionUsage: () => void;
}

/** Runs the Orchestrate LLMs submenu and recovers to the main menu on failures.
 *
 * @param dependencies Explicit use cases and shared menu resources.
 * @returns Whether the submenu closed the shared readline interface.
 */
export async function runOrchestrateLlmItem(
  dependencies: OrchestrateLlmItemDependencies,
): Promise<boolean> {
  const {
    comparisonUseCase,
    evaluationUseCase,
    dynamicSelectionUseCase,
    selector,
    limiter,
    tracker,
    output,
  } = dependencies;
  if (
    !comparisonUseCase ||
    !evaluationUseCase ||
    !dynamicSelectionUseCase ||
    !selector ||
    !limiter ||
    !tracker
  ) {
    output.write(`${cliOperationUnavailableMessage('Orchestrate LLMs')}\n`);
    return false;
  }

  try {
    const closed = await runOrchestrateLlmMenu({
      comparisonUseCase,
      evaluationUseCase,
      dynamicSelectionUseCase,
      selector,
      readline: dependencies.readline,
      limiter,
      tracker,
      output,
    });
    if (closed) return true;
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output.write(`⚠️ ${cliOperationFailedMessage('Orchestrate LLMs')}\n`);
    if (error instanceof AppError) output.write(`Código: ${error.code}\n`);
  }
  return false;
}
