import { cliMenuReadFailedMessage } from '../../../../shared/index.js';

/** Dependencies for the intentionally provisional Agentic Loop option. */
export interface AgenticLoopItemDependencies {
  readonly label: string;
  readonly askToReturn: () => Promise<string | null>;
  readonly isClosed: () => boolean;
  readonly write: (message: string) => void;
  readonly printSessionUsage: () => void;
}

/** Presents the provisional option and waits for an Enter key to return.
 *
 * @param dependencies Callbacks that preserve the shared menu session.
 * @returns Whether the shared readline interface closed during the interaction.
 */
export async function runAgenticLoopItem(
  dependencies: AgenticLoopItemDependencies,
): Promise<boolean> {
  dependencies.write(`\nCaso seleccionado: ${dependencies.label}\n`);
  try {
    const answer = await dependencies.askToReturn();
    if (answer === null || dependencies.isClosed()) return true;
    dependencies.printSessionUsage();
  } catch {
    dependencies.write(`${cliMenuReadFailedMessage()}\n`);
  }
  return false;
}

