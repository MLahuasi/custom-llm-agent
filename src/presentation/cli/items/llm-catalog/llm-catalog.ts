import type {
  ImportLlmCatalogUseCase,
  LlmCatalogImportPlan,
  LlmCatalogSnapshotEntry,
} from "../../../../application/index.js";
import {
  llmCatalogImportFailedMessage,
  llmCatalogPreviewRejectedMessage,
  llmCatalogSourceRejectedMessage,
} from "../../../../shared/index.js";

/** Default editable path shown by the catalog maintenance prompt. */
export const DEFAULT_LLM_CATALOG_CSV_PATH = "data/llm-model-catalog.csv";

/** Snapshot data loaded by the composition root for the CLI. */
export interface LoadedLlmCatalogSnapshot {
  rows: readonly LlmCatalogSnapshotEntry[];
  contentHash: string;
}

/** Dependencies required by the interactive catalog maintenance flow. */
export interface LlmCatalogMaintenanceDependencies {
  readonly importer: ImportLlmCatalogUseCase;
  readonly loadSnapshot: (
    path: string,
  ) => Promise<LoadedLlmCatalogSnapshot>;
  readonly defaultPath?: string;
}

/** Asks one question through the menu's shared readline interface. */
export type CatalogQuestion = (prompt: string) => Promise<string | null>;

/** Runs catalog path selection, preview, confirmation and import.
 *
 * @param dependencies Catalog use case and snapshot loader.
 * @param ask Shared menu question function.
 * @param write Output callback.
 */
export async function runLlmCatalogMaintenance(
  dependencies: LlmCatalogMaintenanceDependencies,
  ask: CatalogQuestion,
  write: (message: string) => void,
): Promise<void> {
  const defaultPath = dependencies.defaultPath ?? DEFAULT_LLM_CATALOG_CSV_PATH;
  const selectedPath = await ask(
    `Ruta del catálogo CSV [${defaultPath}]: `,
  );
  if (selectedPath === null) {
    return;
  }

  const sourcePath = selectedPath.trim() || defaultPath;
  let loaded: LoadedLlmCatalogSnapshot;

  try {
    loaded = await dependencies.loadSnapshot(sourcePath);
  } catch {
    write(`${llmCatalogSourceRejectedMessage()}\n`);
    return;
  }

  const metadata = {
    version: 1,
    importedAt: new Date().toISOString(),
    sourcePath,
    contentHash: loaded.contentHash,
  };
  let plan: LlmCatalogImportPlan;

  try {
    plan = dependencies.importer.preview(loaded.rows, metadata);
  } catch {
    write(`${llmCatalogPreviewRejectedMessage()}\n`);
    return;
  }

  write(formatCatalogPreview(plan));
  const confirmation = await ask(
    "¿Aplicar estos cambios? [s/N]: ",
  );
  if (confirmation === null || !isAffirmative(confirmation)) {
    write("Importación cancelada. No se modificó el catálogo.\n");
    return;
  }

  try {
    const result = dependencies.importer.execute({
      rows: loaded.rows,
      metadata,
      confirmed: true,
    });
    write(
      `Importación aplicada: ${result.summary.added} altas, ` +
        `${result.summary.updated} cambios, ` +
        `${result.summary.deactivated} desactivaciones.\n`,
    );
  } catch {
    write(`${llmCatalogImportFailedMessage()}\n`);
  }
}

/** Formats the changes that must be reviewed before confirmation.
 *
 * @param plan Catalog import plan.
 * @returns Human-readable preview.
 */
function formatCatalogPreview(plan: LlmCatalogImportPlan): string {
  const added = plan.changes.filter((change) => change.type === "added");
  const updated = plan.changes.filter((change) => change.type === "updated");
  const deactivated = plan.changes.filter(
    (change) => change.type === "deactivated",
  );
  const lines = [
    "\n=== Vista previa del catálogo ===\n",
    `Altas: ${added.length}\n`,
    `Cambios: ${updated.length}\n`,
    `Desactivaciones: ${deactivated.length}\n`,
  ];

  for (const change of plan.changes) {
    lines.push(
      `- ${change.type}: ${change.provider}/${change.model} (${change.modelType})\n`,
    );
  }

  return lines.join("");
}

/** Checks the explicit affirmative responses accepted by the CLI.
 *
 * @param value User response.
 * @returns True when the user confirmed the import.
 */
function isAffirmative(value: string): boolean {
  return ["s", "si", "sí", "y", "yes"].includes(
    value.trim().toLowerCase(),
  );
}
