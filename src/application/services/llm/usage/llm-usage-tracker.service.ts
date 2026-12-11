import type { LlmCatalogReader, LlmUsage } from '../../../ports/index.js';
import type {
  LlmUsageCost,
  LlmUsageSummary,
} from './contracts.js';

/** Tracks normalized LLM consumption for the current in-memory session. */
export class LlmUsageTrackerService {
  private readonly usages: TrackedUsage[] = [];

  /** Creates a tracker backed by the active catalog price reader.
   *
   * @param catalog Catalog reader used to freeze prices at record time.
   */
  public constructor(private readonly catalog: LlmCatalogReader) {}

  /** Records usage and freezes the catalog prices used at that moment.
   *
   * @param usage Provider execution usage.
   */
  public record(usage: LlmUsage): void {
    const prices = this.catalog.getPrice(usage.provider, usage.model);
    this.usages.push({
      usage: { ...usage },
      inputPricePerMillion: prices?.inputPricePerMillion ?? null,
      outputPricePerMillion: prices?.outputPricePerMillion ?? null,
    });
  }

  /** Returns defensive copies of all recorded usage entries. */
  public getAll(): LlmUsage[] {
    return this.usages.map(({ usage }) => ({ ...usage }));
  }

  /** Returns every recorded usage entry with its frozen cost. */
  public getAllWithCost(): LlmUsageCost[] {
    return this.usages.map((usage) => this.calculateCost(usage));
  }

  /** Returns the accumulated session usage and cost. */
  public getSummary(): LlmUsageSummary {
    const usages = this.getAllWithCost();
    let totalCost: number | null = 0;

    const summary = usages.reduce(
      (total, usage) => {
        total.providerRequests += usage.providerRequests;
        total.inputTokens += usage.inputTokens;
        total.outputTokens += usage.outputTokens;

        if (usage.totalCost === null) {
          totalCost = null;
        } else if (totalCost !== null) {
          totalCost += usage.totalCost;
        }

        return total;
      },
      { providerRequests: 0, inputTokens: 0, outputTokens: 0 },
    );

    return { ...summary, totalCost };
  }

  /** Returns usage grouped by provider and model.
   *
   * When a model's price changed during the session, its aggregate price is null
   * while the aggregate costs still use each record's frozen price.
   */
  public getSummaryByModel(): LlmUsageCost[] {
    const grouped = new Map<string, LlmUsageCost>();

    for (const tracked of this.usages) {
      const usage = this.calculateCost(tracked);
      const key = `${usage.provider}:${usage.model}`;
      const current = grouped.get(key);

      if (!current) {
        grouped.set(key, usage);
        continue;
      }

      current.providerRequests += usage.providerRequests;
      current.inputTokens += usage.inputTokens;
      current.outputTokens += usage.outputTokens;
      current.inputCost = addCosts(current.inputCost, usage.inputCost);
      current.outputCost = addCosts(current.outputCost, usage.outputCost);
      current.totalCost = addCosts(current.totalCost, usage.totalCost);
      if (current.inputPricePerMillion !== usage.inputPricePerMillion) {
        current.inputPricePerMillion = null;
      }
      if (current.outputPricePerMillion !== usage.outputPricePerMillion) {
        current.outputPricePerMillion = null;
      }
    }

    return [...grouped.values()];
  }

  /** Calculates cost from prices frozen with one usage record.
   *
   * @param tracked Usage and its frozen prices.
   * @returns Cost projection with frozen prices.
   */
  private calculateCost(tracked: TrackedUsage): LlmUsageCost {
    const inputCost = tracked.inputPricePerMillion === null
      ? null
      : (tracked.usage.inputTokens / 1_000_000) * tracked.inputPricePerMillion;
    const outputCost = tracked.outputPricePerMillion === null
      ? null
      : (tracked.usage.outputTokens / 1_000_000) * tracked.outputPricePerMillion;

    return {
      ...tracked.usage,
      inputPricePerMillion: tracked.inputPricePerMillion,
      outputPricePerMillion: tracked.outputPricePerMillion,
      inputCost,
      outputCost,
      totalCost: inputCost === null || outputCost === null
        ? null
        : inputCost + outputCost,
    };
  }
}

interface TrackedUsage {
  usage: LlmUsage;
  inputPricePerMillion: number | null;
  outputPricePerMillion: number | null;
}

/** Adds nullable costs while preserving unknown totals.
 *
 * @param first First cost value.
 * @param second Second cost value.
 * @returns Sum, or null when either cost is unknown.
 */
function addCosts(first: number | null, second: number | null): number | null {
  return first === null || second === null ? null : first + second;
}
