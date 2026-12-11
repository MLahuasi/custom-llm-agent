import { AppError } from '../../../../shared/index.js';

/** Stable error codes raised while selecting or configuring an LLM client. */
export const LLM_SELECTION_ERROR_CODES = {
  providerNotEnabled: 'LLM_PROVIDER_NOT_ENABLED',
  modelNotAvailable: 'LLM_MODEL_NOT_AVAILABLE',
  invalidModelType: 'LLM_INVALID_MODEL_TYPE',
  incompleteConfiguration: 'LLM_INCOMPLETE_CONFIGURATION',
  selectionUnavailable: 'LLM_SELECTION_UNAVAILABLE',
} as const;

/** Union of stable LLM selection error codes. */
export type LlmSelectionErrorCode =
  (typeof LLM_SELECTION_ERROR_CODES)[keyof typeof LLM_SELECTION_ERROR_CODES];

/** Creates a safe error for a provider that is not enabled.
 *
 * @param provider Provider identifier that is unavailable.
 * @returns Safe application error with a stable code.
 */
export function providerNotEnabledError(provider: string): AppError {
  return new AppError(
    `The LLM provider '${provider}' is not enabled.`,
    LLM_SELECTION_ERROR_CODES.providerNotEnabled,
    { context: { provider } },
  );
}

/** Creates a safe error for a model missing from the active catalog.
 *
 * @param provider Provider identifier for the requested model.
 * @param model Model identifier that is unavailable.
 * @returns Safe application error with a stable code.
 */
export function modelNotAvailableError(provider: string, model: string): AppError {
  return new AppError(
    `The LLM model '${model}' is not available for provider '${provider}'.`,
    LLM_SELECTION_ERROR_CODES.modelNotAvailable,
    { context: { provider, model } },
  );
}

/** Creates a safe error for an unsupported catalog model type.
 *
 * @param type Model type that cannot be selected.
 * @returns Safe application error with a stable code.
 */
export function invalidModelTypeError(type: string): AppError {
  return new AppError(
    `The LLM model type '${type}' is not supported for selection.`,
    LLM_SELECTION_ERROR_CODES.invalidModelType,
    { context: { type } },
  );
}

/** Creates a safe error for missing non-secret provider configuration.
 *
 * @param provider Provider requiring configuration.
 * @param variableName Missing environment variable name.
 * @returns Safe application error with a stable code.
 */
export function incompleteConfigurationError(
  provider: string,
  variableName: string,
): AppError {
  return new AppError(
    `The configuration for LLM provider '${provider}' is incomplete.`,
    LLM_SELECTION_ERROR_CODES.incompleteConfiguration,
    { context: { provider, variableName } },
  );
}

/** Creates a safe error when no selectable LLM model is available.
 *
 * @returns Safe application error with a stable code.
 */
export function selectionUnavailableError(): AppError {
  return new AppError(
    'No selectable LLM models are currently available.',
    LLM_SELECTION_ERROR_CODES.selectionUnavailable,
  );
}
