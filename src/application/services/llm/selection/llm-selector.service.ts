import type {
  LlmCatalogModel,
  LlmCatalogReader,
  LlmSelection,
} from '../../../ports/index.js';
import {
  ENVIRONMENT_VARIABLES,
  optionalEnv,
} from '../../../../shared/index.js';

/** Selects active catalog models from providers configured for this process. */
export class LlmSelectorService {
  /** Creates a selector backed by the active LLM catalog.
   *
   * @param catalog Reader for active catalog models.
   */
  public constructor(private readonly catalog: LlmCatalogReader) {}

  /** Lists selectable chat models ordered by provider and input price.
   *
   * @returns Available provider and model selections.
   */
  public listAvailableSelections(): readonly LlmSelection[] {
    // Expose only the identity needed to create a client.
    return this.listAvailableModelOptions().map(({ provider, model }) => ({
      provider,
      model,
    }));
  }

  /** Lists enabled providers that have at least one selectable chat model.
   *
   * @returns Enabled providers with selectable chat models.
   */
  public listAvailableProviders(): readonly string[] {
    return unique(this.listAvailableSelections().map(({ provider }) => provider));
  }

  /** Lists selectable chat model identifiers for one enabled provider.
   *
   * @param provider Provider identifier to filter.
   * @returns Selectable chat model identifiers for the provider.
   */
  public listAvailableModels(provider: string): readonly string[] {
    return this.listAvailableModelOptions(provider)
      .map(({ model }) => model);
  }

  /** Lists selectable catalog rows with prices for one provider.
   *
   * @param provider Optional provider identifier to filter.
   * @returns Active chat models ordered by input price, with unknown prices last.
   */
  public listAvailableModelOptions(
    provider?: string,
  ): readonly LlmCatalogModel[] {
    return this.catalog
      .listActiveModels({ type: 'chat' })
      .filter((model) => model.isActive && model.type === 'chat')
      .filter((model) => provider === undefined || model.provider === provider)
      .filter((model) => this.isProviderEnabled(model.provider))
      .sort(compareCatalogModels);
  }

  /** Determines whether the environment enables a supported provider.
   *
   * @param provider Provider identifier from the catalog.
   * @returns True when the provider has its required configuration.
   */
  private isProviderEnabled(provider: string): boolean {
    // Check only the provider's required value without exposing credential contents.
    switch (provider) {
      case 'anthropic':
        return this.hasEnvironmentValue(ENVIRONMENT_VARIABLES.anthropicApiKey);
      case 'openai':
        return this.hasEnvironmentValue(ENVIRONMENT_VARIABLES.openAiApiKey);
      case 'gemini':
        return this.hasEnvironmentValue(ENVIRONMENT_VARIABLES.geminiApiKey);
      case 'groq':
        return this.hasEnvironmentValue(ENVIRONMENT_VARIABLES.groqApiKey);
      case 'ollama':
        return this.hasEnvironmentValue(ENVIRONMENT_VARIABLES.ollamaBaseUrl);
      default:
        return false;
    }
  }

  /** Checks whether an environment variable contains a non-blank value.
   *
   * @param name Environment variable name to inspect.
   * @returns True when the variable is configured.
   */
  private hasEnvironmentValue(name: string): boolean {
    return optionalEnv(name) !== undefined;
  }
}

/** Sorts catalog rows by provider, input price, output price and model.
 *
 * @param left First catalog model to compare.
 * @param right Second catalog model to compare.
 * @returns Negative, zero, or positive according to the stable ordering.
 */
function compareCatalogModels(left: LlmCatalogModel, right: LlmCatalogModel): number {
  // Keep providers grouped alphabetically before applying their price ordering.
  const providerOrder = compareStrings(left.provider, right.provider);
  if (providerOrder !== 0) {
    return providerOrder;
  }

  const inputPriceOrder = compareNullablePrices(
    left.inputPricePerMillion,
    right.inputPricePerMillion,
  );
  if (inputPriceOrder !== 0) {
    return inputPriceOrder;
  }

  const outputPriceOrder = compareNullablePrices(
    left.outputPricePerMillion,
    right.outputPricePerMillion,
  );
  return outputPriceOrder === 0
    ? compareStrings(left.model, right.model)
    : outputPriceOrder;
}

/** Compares prices while placing unknown values after known prices.
 *
 * @param left First price to compare.
 * @param right Second price to compare.
 * @returns Negative, zero, or positive according to the price ordering.
 */
function compareNullablePrices(left: number | null, right: number | null): number {
  if (left === null && right === null) {
    return 0;
  }
  if (left === null) {
    return 1;
  }
  if (right === null) {
    return -1;
  }
  return left === right ? 0 : left < right ? -1 : 1;
}

/** Compares two identifiers using a stable code-unit ordering.
 *
 * @param left First identifier to compare.
 * @param right Second identifier to compare.
 * @returns Negative, zero, or positive according to the stable ordering.
 */
function compareStrings(left: string, right: string): number {
  // Return equality explicitly before applying the strict ordering comparison.
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

/** Removes repeated values while preserving their first sorted occurrence.
 *
 * @param values Values to deduplicate.
 * @returns Values without duplicates.
 */
function unique(values: readonly string[]): readonly string[] {
  // Set preserves the order produced by the already sorted selections.
  return [...new Set(values)];
}
