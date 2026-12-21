import type {
  AgenticLoopRagInteractionPort,
  AgenticLoopRagResult,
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
import { AgenticLoopRagCliInteraction } from './agentic-loop-rag.js';
import type { Interface as ReadlineInterface } from 'node:readline/promises';
import type { Writable } from 'node:stream';

/** Dependencies for running Agentic Loop with RAG. */
export interface AgenticLoopRagItemDependencies {
  readonly run?: (interaction: AgenticLoopRagInteractionPort) => Promise<AgenticLoopRagResult>;
  readonly selector?: LlmSelectorService;
  readonly readline: ReadlineInterface;
  readonly limiter?: LlmUsageLimiterService;
  readonly tracker?: LlmUsageTrackerService;
  readonly output: Writable;
  readonly printSessionUsage: () => void;
}

/** Runs Agentic Loop with RAG while preserving shared session resources.
 *
 * @param dependencies Explicit application services and shared CLI resources.
 * @returns Whether the shared readline interface was closed by the flow.
 */
export async function runAgenticLoopRagItem(
  dependencies: AgenticLoopRagItemDependencies,
): Promise<boolean> {
  const { run, selector, limiter, tracker, output } = dependencies;
  if (!run || !selector || !limiter || !tracker) {
    output.write(`${cliOperationUnavailableMessage('Agentic Loop with RAG')}\n`);
    return false;
  }

  try {
    const interaction = new AgenticLoopRagCliInteraction({
      selector,
      readline: dependencies.readline,
      limiter,
      tracker,
      output,
    });
    const result = await run(interaction);
    if (result.status === 'closed') return true;
    if (result.status === 'exited') dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    output.write(`${cliOperationFailedMessage('Agentic Loop with RAG')}\n`);
    if (error instanceof AppError) output.write(`Código: ${error.code}\n`);
  }
  return false;
}
