import type { GuardrailsUseCase } from '../../../../application/index.js';
import { runGuardrailsMenu } from './guardrails.js';

/** Dependencies for running the Guardrails menu option. */
export interface GuardrailsItemDependencies {
  readonly useCase?: GuardrailsUseCase;
  readonly ask: (prompt: string) => Promise<string | null>;
  readonly write: (message: string) => void;
  readonly isTTY: boolean;
  readonly printSessionUsage: () => void;
}

/** Runs Guardrails when its application use case is available.
 *
 * @param dependencies Explicit shared menu services and presentation callbacks.
 */
export async function runGuardrailsItem(
  dependencies: GuardrailsItemDependencies,
): Promise<void> {
  if (!dependencies.useCase) {
    dependencies.write('Los Guardrails no están disponibles.\n');
    return;
  }

  await runGuardrailsMenu({
    useCase: dependencies.useCase,
    ask: dependencies.ask,
    write: dependencies.write,
    isTTY: dependencies.isTTY,
  });
  dependencies.printSessionUsage();
}
