import { AppError } from './app-error.js';

/** Stable error codes used by CLI input and LLM selection. */
export const CLI_ERROR_CODES = {
  providerNotEnabled: 'LLM_PROVIDER_NOT_ENABLED',
  modelNotAvailable: 'LLM_MODEL_NOT_AVAILABLE',
  invalidModelType: 'LLM_INVALID_MODEL_TYPE',
  incompleteConfiguration: 'LLM_INCOMPLETE_CONFIGURATION',
  selectionUnavailable: 'LLM_SELECTION_UNAVAILABLE',
  inputUnavailable: 'CLI_INPUT_UNAVAILABLE',
  invalidOption: 'CLI_INVALID_OPTION',
} as const;

/** Union of stable CLI error codes. */
export type CliErrorCode =
  (typeof CLI_ERROR_CODES)[keyof typeof CLI_ERROR_CODES];

/** Creates a safe error for a provider that is not enabled.
 *
 * @param provider Provider identifier that is unavailable.
 * @returns Application error with a stable CLI code.
 */
export function providerNotEnabledError(provider: string): AppError {
  return new AppError(
    `El proveedor LLM '${provider}' no está habilitado.`,
    CLI_ERROR_CODES.providerNotEnabled,
    { context: { provider } },
  );
}

/** Creates a safe error for a model missing from the active catalog.
 *
 * @param provider Provider identifier for the requested model.
 * @param model Model identifier that is unavailable.
 * @returns Application error with a stable CLI code.
 */
export function modelNotAvailableError(
  provider: string,
  model: string,
): AppError {
  return new AppError(
    `El modelo LLM '${model}' no está disponible para el proveedor '${provider}'.`,
    CLI_ERROR_CODES.modelNotAvailable,
    { context: { provider, model } },
  );
}

/** Creates a safe error for an unsupported catalog model type.
 *
 * @param type Model type that cannot be selected.
 * @returns Application error with a stable CLI code.
 */
export function invalidModelTypeError(type: string): AppError {
  return new AppError(
    `El tipo de modelo LLM '${type}' no es compatible con la selección.`,
    CLI_ERROR_CODES.invalidModelType,
    { context: { type } },
  );
}

/** Creates a safe error for missing non-secret provider configuration.
 *
 * @param provider Provider requiring configuration.
 * @param variableName Missing environment variable name.
 * @returns Application error with a stable CLI code.
 */
export function incompleteConfigurationError(
  provider: string,
  variableName: string,
): AppError {
  return new AppError(
    `La configuración del proveedor LLM '${provider}' está incompleta.`,
    CLI_ERROR_CODES.incompleteConfiguration,
    { context: { provider, variableName } },
  );
}

/** Creates a safe error when no selectable LLM model is available.
 *
 * @returns Application error with a stable CLI code.
 */
export function selectionUnavailableError(): AppError {
  return new AppError(
    'No hay modelos LLM disponibles para seleccionar.',
    CLI_ERROR_CODES.selectionUnavailable,
  );
}

/** Returns the reusable message for unavailable CLI input.
 *
 * @returns Safe user-facing CLI message.
 */
export function cliInputUnavailableMessage(): string {
  return 'No se pudo leer la entrada. Inténtalo nuevamente.';
}

/** Returns the reusable message for an invalid CLI option.
 *
 * @returns Safe user-facing CLI message.
 */
export function cliInvalidOptionMessage(): string {
  return 'Opción inválida. Inténtalo nuevamente.';
}

/** Returns the reusable message for a recoverable menu read failure.
 *
 * @returns Safe user-facing CLI message.
 */
export function cliMenuReadFailedMessage(): string {
  return 'No se pudo leer la entrada del menú. Inténtalo nuevamente.';
}

/** Returns the reusable message for a recoverable menu operation failure.
 *
 * @param operation Name of the CLI operation.
 * @returns Safe user-facing CLI message.
 */
export function cliOperationFailedMessage(operation: string): string {
  return `No se pudo ejecutar ${operation}. Inténtalo nuevamente.`;
}

/** Returns the reusable message for an unavailable menu operation.
 *
 * @param operation Name of the CLI operation.
 * @returns Safe user-facing CLI message.
 */
export function cliOperationUnavailableMessage(operation: string): string {
  return `${operation} no está disponible.`;
}

/** Returns the usage instruction for the catalog import command.
 *
 * @returns Safe command usage text.
 */
export function catalogImportUsageMessage(): string {
  return 'Uso: npm run catalog:import -- <ruta-csv>';
}

/** Returns the safe CLI message for an unreadable or invalid catalog source.
 *
 * @returns User-facing catalog recovery message.
 */
export function llmCatalogSourceRejectedMessage(): string {
  return 'No se pudo leer o validar el catálogo CSV.';
}

/** Returns the safe CLI message for a catalog snapshot rejected during preview.
 *
 * @returns User-facing catalog recovery message.
 */
export function llmCatalogPreviewRejectedMessage(): string {
  return 'El catálogo CSV no es válido y no se aplicaron cambios.';
}

/** Returns the safe CLI message for a failed catalog import.
 *
 * @returns User-facing catalog recovery message.
 */
export function llmCatalogImportFailedMessage(): string {
  return 'No se pudo aplicar la importación. No se conservaron cambios parciales.';
}
