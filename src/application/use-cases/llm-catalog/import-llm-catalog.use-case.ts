import type {
  LlmCatalogImportPlan,
  LlmCatalogPort,
  LlmCatalogSnapshotEntry,
  LlmCatalogSnapshotMetadata,
} from "../../ports/index.js";

/** Input required to validate and import one complete catalog snapshot. */
export interface ImportLlmCatalogRequest {
  rows: readonly LlmCatalogSnapshotEntry[];
  metadata: LlmCatalogSnapshotMetadata;
  confirmed: boolean;
}

/** Counts the changes shown by an import preview. */
export interface LlmCatalogImportSummary {
  added: number;
  updated: number;
  deactivated: number;
  total: number;
}

/** Result returned after previewing or applying a catalog snapshot. */
export interface ImportLlmCatalogResult {
  plan: LlmCatalogImportPlan;
  summary: LlmCatalogImportSummary;
  applied: boolean;
  cancelled: boolean;
}

/** Coordinates catalog validation, preview, confirmation and atomic application. */
export class ImportLlmCatalogUseCase {
  /** Creates an import use case with an injected catalog port.
   *
   * @param catalog Catalog validation, planning and persistence port.
   */
  public constructor(private readonly catalog: LlmCatalogPort) {}

  /** Validates and plans a snapshot without modifying persistence.
   *
   * @param rows Snapshot rows to validate.
   * @param metadata Snapshot metadata.
   * @returns Complete preview plan.
   */
  public preview(
    rows: readonly LlmCatalogSnapshotEntry[],
    metadata: LlmCatalogSnapshotMetadata,
  ): LlmCatalogImportPlan {
    // Validate explicitly before planning so preview and application share the same gate.
    this.catalog.validateSnapshot(rows);
    return this.catalog.planSnapshot(rows, metadata);
  }

  /** Validates, previews and conditionally applies a snapshot.
   *
   * @param request Import data and explicit confirmation.
   * @returns Preview summary and application status.
   */
  public execute(request: ImportLlmCatalogRequest): ImportLlmCatalogResult {
    // Build the complete plan before checking confirmation so cancellation still returns a preview.
    const plan = this.preview(request.rows, request.metadata);
    const summary = summarizeChanges(plan);

    if (!request.confirmed) {
      return { plan, summary, applied: false, cancelled: true };
    }

    // The persistence port owns the single atomic transaction for the approved plan.
    this.catalog.applySnapshot(plan);
    return { plan, summary, applied: true, cancelled: false };
  }
}

/** Counts additions, updates and deactivations in a plan.
 *
 * @param plan Catalog import plan.
 * @returns Change summary.
 */
function summarizeChanges(plan: LlmCatalogImportPlan): LlmCatalogImportSummary {
  const summary: LlmCatalogImportSummary = {
    added: 0,
    updated: 0,
    deactivated: 0,
    total: plan.changes.length,
  };

  for (const change of plan.changes) {
    summary[change.type] += 1;
  }

  return summary;
}
