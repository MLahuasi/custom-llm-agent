import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  ImportLlmCatalogUseCase,
} from "../../application/index.js";
import {
  parseLlmCatalogCsv,
  SqliteLlmCatalogAdapter,
} from "../../infrastructure/index.js";
import {
  csvReadFailedError,
  ENVIRONMENT_VARIABLES,
  catalogImportUsageMessage,
  handleError,
  loadEnvironment,
  optionalEnv,
} from "../../shared/index.js";

/** Runs the non-interactive catalog import command. */
async function main(): Promise<void> {
  loadEnvironment();
  const sourcePath = process.argv[2];

  if (!sourcePath) {
    console.error(catalogImportUsageMessage());
    process.exitCode = 1;
    return;
  }

  let database: SqliteLlmCatalogAdapter | undefined;

  try {
    // Read and validate the complete CSV before planning any database changes.
    let content: string;
    try {
      content = await readFile(sourcePath, "utf8");
    } catch (cause: unknown) {
      throw csvReadFailedError(cause, sourcePath);
    }
    const csvRows = parseLlmCatalogCsv(content);
    const rows = csvRows.map((row) => ({
      provider: row.provider,
      model: row.model,
      type: row.type,
      inputPricePerMillion: row.inputPricePerMillion,
      outputPricePerMillion: row.outputPricePerMillion,
      toolCalling: row.toolCalling,
    }));
    const metadata = {
      version: 1,
      importedAt: new Date().toISOString(),
      sourcePath,
      contentHash: createHash("sha256").update(content, "utf8").digest("hex"),
    };

    // Do not create or seed a catalog database until the source snapshot is valid.
    database = new SqliteLlmCatalogAdapter(
      optionalEnv(ENVIRONMENT_VARIABLES.llmCatalogDbPath) ?? "data/llm-catalog.sqlite",
    );
    const importer = new ImportLlmCatalogUseCase(database);

    // Use the same preview and confirmed execution path as the interactive menu.
    const preview = importer.preview(rows, metadata);
    console.log(
      `Vista previa: ${preview.changes.filter(({ type }) => type === "added").length} altas, ` +
        `${preview.changes.filter(({ type }) => type === "updated").length} cambios, ` +
        `${preview.changes.filter(({ type }) => type === "deactivated").length} desactivaciones.`,
    );
    const result = importer.execute({ rows, metadata, confirmed: true });
    console.log(
      `Importación aplicada: ${result.summary.added} altas, ` +
        `${result.summary.updated} cambios, ` +
        `${result.summary.deactivated} desactivaciones.`,
    );
  } catch (error) {
    // Keep command failures safe and return a non-zero process status.
    handleError(error);
    process.exitCode = 1;
  } finally {
    database?.close();
  }
}

await main();
