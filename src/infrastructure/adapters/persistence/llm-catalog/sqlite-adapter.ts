import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import type {
  LlmCatalogChange,
  LlmCatalogImportPlan,
  LlmCatalogModel,
  LlmCatalogModelType,
  LlmCatalogPort,
  LlmCatalogSnapshotEntry,
  LlmCatalogSnapshotMetadata,
} from "../../../../application/index.js";
import {
  AppError,
  SUPPORTED_LLM_PROVIDERS,
} from "../../../../shared/index.js";
import { parseLlmCatalogCsv } from "./csv-reader.js";

const SCHEMA_VERSION = 2;

/** Default versioned CSV used to initialize a brand-new catalog database. */
export const DEFAULT_LLM_CATALOG_SEED_PATH = "data/llm-model-catalog.csv";

interface CatalogModelRow {
  provider: string;
  model: string;
  type: LlmCatalogModelType;
  input_price_per_million: number | null;
  output_price_per_million: number | null;
  tool_calling: number;
  is_active: number;
  updated_at: string;
}

interface SeedSnapshot {
  rows: readonly LlmCatalogSnapshotEntry[];
  metadata: LlmCatalogSnapshotMetadata;
}

/** Persists and queries the LLM catalog in a versioned SQLite database. */
export class SqliteLlmCatalogAdapter implements LlmCatalogPort {
  private readonly database: Database.Database;

  private readonly listActiveStatement: Database.Statement;

  private readonly listActiveByProviderStatement: Database.Statement;

  private readonly listActiveByTypeStatement: Database.Statement;

  private readonly listActiveByProviderAndTypeStatement: Database.Statement;

  private readonly findActiveStatement: Database.Statement;

  private readonly getPriceStatement: Database.Statement;

  private readonly getPriceByModelStatement: Database.Statement;

  private readonly listAllStatement: Database.Statement;

  private readonly upsertModelStatement: Database.Statement;

  private readonly deactivateModelStatement: Database.Statement;

  private readonly upsertStateStatement: Database.Statement;

  /** Opens the database, creates its parent directory and migrates its schema.
   *
   * @param databasePath SQLite file path.
   * @param seedPath Versioned CSV used only when the database does not exist.
   */
  public constructor(
    databasePath: string,
    seedPath = DEFAULT_LLM_CATALOG_SEED_PATH,
  ) {
    const databaseDidNotExist = !existsSync(databasePath);
    const seed = databaseDidNotExist
      ? readSeedSnapshot(seedPath)
      : undefined;

    // Ensure a configurable nested database path can be opened on first use.
    mkdirSync(dirname(databasePath), { recursive: true });
    this.database = new Database(databasePath);
    this.migrateSchema();

    // Prepare every recurring query once so callers never interpolate values into SQL.
    this.listActiveStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models WHERE is_active = 1 ORDER BY provider, model, type",
    );
    this.listActiveByProviderStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models WHERE is_active = 1 AND provider = ? ORDER BY provider, model, type",
    );
    this.listActiveByTypeStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models WHERE is_active = 1 AND type = ? ORDER BY provider, model, type",
    );
    this.listActiveByProviderAndTypeStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models WHERE is_active = 1 AND provider = ? AND type = ? ORDER BY provider, model, type",
    );
    this.findActiveStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models WHERE provider = ? AND model = ? AND type = ? AND is_active = 1",
    );
    this.getPriceStatement = this.database.prepare(
      "SELECT input_price_per_million, output_price_per_million FROM llm_models WHERE provider = ? AND model = ? AND type = ? AND is_active = 1",
    );
    this.getPriceByModelStatement = this.database.prepare(
      "SELECT input_price_per_million, output_price_per_million FROM llm_models WHERE provider = ? AND model = ? AND is_active = 1 ORDER BY type LIMIT 1",
    );
    this.listAllStatement = this.database.prepare(
      "SELECT provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at FROM llm_models",
    );
    this.upsertModelStatement = this.database.prepare(
      "INSERT INTO llm_models (provider, model, type, input_price_per_million, output_price_per_million, tool_calling, is_active, updated_at) VALUES (@provider, @model, @type, @inputPricePerMillion, @outputPricePerMillion, @toolCalling, 1, @updatedAt) ON CONFLICT(provider, model, type) DO UPDATE SET input_price_per_million = excluded.input_price_per_million, output_price_per_million = excluded.output_price_per_million, tool_calling = excluded.tool_calling, is_active = 1, updated_at = excluded.updated_at",
    );
    this.deactivateModelStatement = this.database.prepare(
      "UPDATE llm_models SET is_active = 0, updated_at = @updatedAt WHERE provider = @provider AND model = @model AND type = @type AND is_active = 1",
    );
    this.upsertStateStatement = this.database.prepare(
      "INSERT INTO llm_catalog_state (id, snapshot_version, imported_at, source_path, content_hash) VALUES (1, @version, @importedAt, @sourcePath, @contentHash) ON CONFLICT(id) DO UPDATE SET snapshot_version = excluded.snapshot_version, imported_at = excluded.imported_at, source_path = excluded.source_path, content_hash = excluded.content_hash",
    );

    // Seed only a database that was absent before this adapter was opened.
    if (seed) {
      this.applySnapshot(this.planSnapshot(seed.rows, seed.metadata));
    }
  }

  /** Lists active catalog models using optional filters.
   *
   * @param filter Optional provider and type filters.
   * @returns Active catalog models.
   */
  public listActiveModels(filter?: {
    provider?: string;
    type?: LlmCatalogModelType;
  }): readonly LlmCatalogModel[] {
    let rows: CatalogModelRow[];
    if (filter?.provider && filter.type) {
      rows = this.listActiveByProviderAndTypeStatement.all(
        filter.provider,
        filter.type,
      ) as CatalogModelRow[];
    } else if (filter?.provider) {
      rows = this.listActiveByProviderStatement.all(filter.provider) as CatalogModelRow[];
    } else if (filter?.type) {
      rows = this.listActiveByTypeStatement.all(filter.type) as CatalogModelRow[];
    } else {
      rows = this.listActiveStatement.all() as CatalogModelRow[];
    }

    return rows.map(mapModelRow);
  }

  /** Finds one active catalog model.
   *
   * @param provider Provider identifier.
   * @param model Exact model identifier.
   * @param type Model category.
   * @returns The active model, or undefined.
   */
  public findActiveModel(
    provider: string,
    model: string,
    type: LlmCatalogModelType,
  ): LlmCatalogModel | undefined {
    const row = this.findActiveStatement.get(provider, model, type) as
      | CatalogModelRow
      | undefined;
    return row ? mapModelRow(row) : undefined;
  }

  /** Reads active prices for one catalog model.
   *
   * @param provider Provider identifier.
   * @param model Exact model identifier.
   * @param type Model category.
   * @returns Price values, or undefined.
   */
  public getPrice(
    provider: string,
    model: string,
    type?: LlmCatalogModelType,
  ): Pick<LlmCatalogModel, "inputPricePerMillion" | "outputPricePerMillion"> | undefined {
    const row = (type
      ? this.getPriceStatement.get(provider, model, type)
      : this.getPriceByModelStatement.get(provider, model)) as
      | Pick<
          CatalogModelRow,
          "input_price_per_million" | "output_price_per_million"
        >
      | undefined;
    return row
      ? {
          inputPricePerMillion: row.input_price_per_million,
          outputPricePerMillion: row.output_price_per_million,
        }
      : undefined;
  }

  /** Validates snapshot invariants before planning an import.
   *
   * @param rows Snapshot rows to validate.
   */
  public validateSnapshot(rows: readonly LlmCatalogSnapshotEntry[]): void {
    const identities = new Set<string>();
    rows.forEach((row) => {
      if (!SUPPORTED_LLM_PROVIDERS.has(row.provider) || !row.model) {
        throw new AppError("The LLM catalog snapshot is invalid.", "LLM_CATALOG_INVALID_SNAPSHOT");
      }
      if (row.type !== "chat" && row.type !== "embedding") {
        throw new AppError("The LLM catalog snapshot is invalid.", "LLM_CATALOG_INVALID_SNAPSHOT");
      }
      validatePrice(row.inputPricePerMillion);
      validatePrice(row.outputPricePerMillion);

      const identity = `${row.provider}\u0000${row.model}\u0000${row.type}`;
      if (identities.has(identity)) {
        throw new AppError("The LLM catalog snapshot contains a duplicate model.", "LLM_CATALOG_DUPLICATE_MODEL");
      }
      identities.add(identity);
    });
  }

  /** Creates a plan without changing the database.
   *
   * @param rows Validated snapshot rows.
   * @param metadata Snapshot metadata.
   * @returns A complete import plan.
   */
  public planSnapshot(
    rows: readonly LlmCatalogSnapshotEntry[],
    metadata: LlmCatalogSnapshotMetadata,
  ): LlmCatalogImportPlan {
    this.validateSnapshot(rows);
    const existingRows = this.listAllStatement.all() as CatalogModelRow[];
    const existing = new Map(
      existingRows.map((row) => [modelIdentity(row), mapModelRow(row)]),
    );
    const changes: LlmCatalogChange[] = [];
    const incoming = new Set<string>();

    rows.forEach((row) => {
      const identity = snapshotIdentity(row);
      incoming.add(identity);
      const before = existing.get(identity) ?? null;
      if (!before) {
        changes.push({ ...changeFor(row, "added", null), after: row });
      } else if (
        !before.isActive ||
        before.inputPricePerMillion !== row.inputPricePerMillion ||
        before.outputPricePerMillion !== row.outputPricePerMillion
        || before.toolCalling !== row.toolCalling
      ) {
        changes.push({ ...changeFor(row, "updated", before), after: row });
      }
    });

    existing.forEach((model, identity) => {
      if (model.isActive && !incoming.has(identity)) {
        changes.push({
          type: "deactivated",
          provider: model.provider,
          model: model.model,
          modelType: model.type,
          before: model,
          after: null,
        });
      }
    });

    return {
      metadata,
      rows: [...rows],
      changes,
    };
  }

  /** Applies all snapshot changes in one synchronous transaction.
   *
   * @param plan Complete import plan.
   */
  public applySnapshot(plan: LlmCatalogImportPlan): void {
    this.validateSnapshot(plan.rows);
    const apply = this.database.transaction(() => {
      for (const row of plan.rows) {
        this.upsertModelStatement.run({
          provider: row.provider,
          model: row.model,
          type: row.type,
          inputPricePerMillion: row.inputPricePerMillion,
          outputPricePerMillion: row.outputPricePerMillion,
          toolCalling: row.toolCalling ? 1 : 0,
          updatedAt: plan.metadata.importedAt,
        });
      }

      const incoming = new Set(plan.rows.map(snapshotIdentity));
      const activeRows = this.listAllStatement.all() as CatalogModelRow[];
      for (const row of activeRows) {
        if (row.is_active === 1 && !incoming.has(modelIdentity(row))) {
          this.deactivateModelStatement.run({
            provider: row.provider,
            model: row.model,
            type: row.type,
            updatedAt: plan.metadata.importedAt,
          });
        }
      }

      this.upsertStateStatement.run(plan.metadata);
    });

    apply();
  }

  /** Closes the SQLite connection explicitly.
   */
  public close(): void {
    this.database.close();
  }

  /** Creates or migrates the SQLite schema to the current version. */
  private migrateSchema(): void {
    const currentVersion = Number(
      this.database.pragma("user_version", { simple: true }),
    );
    if (currentVersion > SCHEMA_VERSION) {
      throw new AppError(
        "The LLM catalog database version is newer than this application supports.",
        "LLM_CATALOG_SCHEMA_UNSUPPORTED",
        { context: { currentVersion, supportedVersion: SCHEMA_VERSION } },
      );
    }

    // Use id = 1 to enforce the single catalog-state row.
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS llm_models (
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('chat', 'embedding')),
        input_price_per_million REAL,
        output_price_per_million REAL,
        tool_calling INTEGER NOT NULL DEFAULT 0 CHECK (tool_calling IN (0, 1)),
        is_active INTEGER NOT NULL CHECK (is_active IN (0, 1)),
        updated_at TEXT NOT NULL,
        PRIMARY KEY (provider, model, type)
      );
      CREATE TABLE IF NOT EXISTS llm_catalog_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        snapshot_version INTEGER NOT NULL,
        imported_at TEXT NOT NULL,
        source_path TEXT NOT NULL,
        content_hash TEXT NOT NULL
      );
    `);

    // Add the capability column to databases created with schema version 1.
    const columns = this.database.pragma("table_info(llm_models)") as Array<{
      name: string;
    }>;
    if (!columns.some((column) => column.name === "tool_calling")) {
      this.database.exec(
        "ALTER TABLE llm_models ADD COLUMN tool_calling INTEGER NOT NULL DEFAULT 0 CHECK (tool_calling IN (0, 1))",
      );
    }

    this.database.exec(`PRAGMA user_version = ${SCHEMA_VERSION};`);
  }
}

/** Maps one SQLite row into the application port contract.
 *
 * @param row SQLite model row.
 * @returns Application catalog model.
 */
function mapModelRow(row: CatalogModelRow): LlmCatalogModel {
  return {
    provider: row.provider,
    model: row.model,
    type: row.type,
    inputPricePerMillion: row.input_price_per_million,
    outputPricePerMillion: row.output_price_per_million,
    toolCalling: row.tool_calling === 1,
    isActive: row.is_active === 1,
    updatedAt: row.updated_at,
  };
}

/** Returns the stable identity of a database row.
 *
 * @param row SQLite model row.
 * @returns Stable model identity.
 */
function modelIdentity(row: CatalogModelRow | LlmCatalogModel): string {
  return `${row.provider}\u0000${row.model}\u0000${row.type}`;
}

/** Returns the stable identity of a snapshot row.
 *
 * @param row Snapshot row.
 * @returns Stable model identity.
 */
function snapshotIdentity(row: LlmCatalogSnapshotEntry): string {
  return `${row.provider}\u0000${row.model}\u0000${row.type}`;
}

/** Creates a change object for an added or updated model.
 *
 * @param row Incoming snapshot row.
 * @param type Change type.
 * @param before Previously persisted model.
 * @returns Planned change without its incoming row.
 */
function changeFor(
  row: LlmCatalogSnapshotEntry,
  type: "added" | "updated",
  before: LlmCatalogModel | null,
): LlmCatalogChange {
  return {
    type,
    provider: row.provider,
    model: row.model,
    modelType: row.type,
    before,
    after: null,
  };
}

/** Validates one nullable catalog price.
 *
 * @param value Candidate price.
 */
function validatePrice(value: number | null): void {
  if (value !== null && (!Number.isFinite(value) || value < 0)) {
    throw new AppError("The LLM catalog snapshot contains an invalid price.", "LLM_CATALOG_INVALID_PRICE");
  }
}

/** Reads the versioned seed and prepares its import metadata before database creation.
 *
 * @param seedPath Versioned CSV seed path.
 * @returns Parsed seed rows and metadata.
 */
function readSeedSnapshot(seedPath: string): SeedSnapshot {
  let content: string;
  try {
    content = readFileSync(seedPath, "utf8");
  } catch (error) {
    throw new AppError(
      "The LLM catalog seed could not be read.",
      "LLM_CATALOG_SEED_READ_FAILED",
      { cause: error, context: { seedPath } },
    );
  }

  const rows = parseLlmCatalogCsv(content).map((row) => ({
    provider: row.provider,
    model: row.model,
    type: row.type,
    inputPricePerMillion: row.inputPricePerMillion,
    outputPricePerMillion: row.outputPricePerMillion,
    toolCalling: row.toolCalling,
  }));

  return {
    rows,
    metadata: {
      version: 1,
      importedAt: new Date().toISOString(),
      sourcePath: seedPath,
      contentHash: createHash("sha256").update(content, "utf8").digest("hex"),
    },
  };
}
