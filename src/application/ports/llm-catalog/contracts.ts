/** Catalog model categories supported by the application. */
export type LlmCatalogModelType = "chat" | "embedding";

/** A model row exposed by the active catalog. */
export interface LlmCatalogModel {
  provider: string;
  model: string;
  type: LlmCatalogModelType;
  inputPricePerMillion: number | null;
  outputPricePerMillion: number | null;
  toolCalling: boolean;
  isActive: boolean;
  updatedAt: string;
}

/** A model row proposed by a complete catalog snapshot. */
export interface LlmCatalogSnapshotEntry {
  provider: string;
  model: string;
  type: LlmCatalogModelType;
  inputPricePerMillion: number | null;
  outputPricePerMillion: number | null;
  toolCalling: boolean;
}

/** Snapshot metadata required to create an import plan. */
export interface LlmCatalogSnapshotMetadata {
  version: number;
  importedAt: string;
  sourcePath: string;
  contentHash: string;
}

/** Type of change produced by comparing a snapshot with the persisted catalog. */
export type LlmCatalogChangeType = "added" | "updated" | "deactivated";

/** One planned catalog change. */
export interface LlmCatalogChange {
  type: LlmCatalogChangeType;
  provider: string;
  model: string;
  modelType: LlmCatalogModelType;
  before: LlmCatalogModel | null;
  after: LlmCatalogSnapshotEntry | null;
}

/** Complete, validated plan for an atomic catalog snapshot import. */
export interface LlmCatalogImportPlan {
  metadata: LlmCatalogSnapshotMetadata;
  rows: readonly LlmCatalogSnapshotEntry[];
  changes: readonly LlmCatalogChange[];
}

/** Reads active models and prices from the catalog. */
export interface LlmCatalogReader {
  /** Lists active catalog models, optionally filtered by provider and type.
   *
   * @param filter Optional provider and model type filters.
   * @returns Active catalog models.
   */
  listActiveModels(filter?: {
    provider?: string;
    type?: LlmCatalogModelType;
  }): readonly LlmCatalogModel[];

  /** Finds one active model by its stable catalog identity.
   *
   * @param provider Provider identifier.
   * @param model Exact model identifier.
   * @param type Model category.
   * @returns The active model, or undefined when it is unavailable.
   */
  findActiveModel(
    provider: string,
    model: string,
    type: LlmCatalogModelType,
  ): LlmCatalogModel | undefined;

  /** Gets the prices used to calculate one usage record.
   *
   * @param provider Provider identifier.
   * @param model Exact model identifier.
   * @param type Model category.
   * @returns The matching active model prices, or undefined when unavailable.
   */
  getPrice(
    provider: string,
    model: string,
    type?: LlmCatalogModelType,
  ): Pick<LlmCatalogModel, "inputPricePerMillion" | "outputPricePerMillion"> | undefined;
}

/** Validates a complete snapshot without changing persistence. */
export interface LlmCatalogSnapshotValidator {
  /** Validates snapshot rows and throws when any row is invalid.
   *
   * @param rows Snapshot rows to validate.
   */
  validateSnapshot(rows: readonly LlmCatalogSnapshotEntry[]): void;
}

/** Compares a snapshot with persistence and creates an import plan. */
export interface LlmCatalogSnapshotPlanner {
  /** Creates a complete plan without applying its changes.
   *
   * @param rows Validated snapshot rows.
   * @param metadata Snapshot metadata.
   * @returns The planned atomic import.
   */
  planSnapshot(
    rows: readonly LlmCatalogSnapshotEntry[],
    metadata: LlmCatalogSnapshotMetadata,
  ): LlmCatalogImportPlan;
}

/** Applies one complete catalog plan atomically. */
export interface LlmCatalogSnapshotWriter {
  /** Applies all plan changes as one persistence operation.
   *
   * @param plan Complete catalog import plan.
   */
  applySnapshot(plan: LlmCatalogImportPlan): void;
}

/** Combined catalog port used by import use cases and infrastructure adapters. */
export interface LlmCatalogPort
  extends
    LlmCatalogReader,
    LlmCatalogSnapshotValidator,
    LlmCatalogSnapshotPlanner,
    LlmCatalogSnapshotWriter {}
