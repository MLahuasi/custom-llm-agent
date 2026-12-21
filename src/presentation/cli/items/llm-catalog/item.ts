import type { LlmCatalogMaintenanceDependencies } from './llm-catalog.js';
import { runLlmCatalogMaintenance } from './llm-catalog.js';
import { cliOperationUnavailableMessage } from '../../../../shared/index.js';

/** Dependencies for running the LLM catalog maintenance option. */
export interface LlmCatalogItemDependencies {
  readonly maintenance?: LlmCatalogMaintenanceDependencies;
  readonly ask: (prompt: string) => Promise<string | null>;
  readonly write: (message: string) => void;
  readonly printSessionUsage: () => void;
}

/** Runs catalog preview/import and reports shared usage after the flow.
 *
 * @param dependencies Maintenance services and shared menu callbacks.
 */
export async function runLlmCatalogItem(
  dependencies: LlmCatalogItemDependencies,
): Promise<void> {
  if (!dependencies.maintenance) {
    dependencies.write(
      `${cliOperationUnavailableMessage('El mantenimiento del catálogo')}\n`,
    );
    return;
  }
  await runLlmCatalogMaintenance(
    dependencies.maintenance,
    dependencies.ask,
    dependencies.write,
  );
  dependencies.printSessionUsage();
}
