import type { LlmSelectorService, StreamingResponseUseCase } from '../../../../application/index.js';
import { handleError, cliOperationUnavailableMessage } from '../../../../shared/index.js';
import { StreamingResponseCliInteraction, writeStreamingResponseError, writeStreamingResponseResult } from './streaming-response.js';

/** Dependencies for running the Streaming Response menu option. */
export interface StreamingResponseItemDependencies {
  readonly useCase?: StreamingResponseUseCase;
  readonly selector?: LlmSelectorService;
  readonly readline: ConstructorParameters<typeof StreamingResponseCliInteraction>[0]['readline'];
  readonly output: ConstructorParameters<typeof StreamingResponseCliInteraction>[0]['output'];
  readonly isTTY: boolean;
  readonly printSessionUsage: () => void;
}

/** Executes Streaming Response while preserving partial output on failures.
 *
 * @param dependencies Explicit use case, selector, and shared menu resources.
 */
export async function runStreamingResponseItem(
  dependencies: StreamingResponseItemDependencies,
): Promise<void> {
  const { useCase, selector, output } = dependencies;
  if (!useCase || !selector) {
    output?.write(`${cliOperationUnavailableMessage('Streaming Response')}\n`);
    return;
  }
  try {
    const interaction = new StreamingResponseCliInteraction({
      selector,
      readline: dependencies.readline,
      output,
    });
    const result = await useCase.execute(interaction);
    writeStreamingResponseResult(result, (message) => output?.write(message), dependencies.isTTY);
    dependencies.printSessionUsage();
  } catch (error: unknown) {
    handleError(error);
    writeStreamingResponseError((message) => output?.write(message), error);
  }
}
