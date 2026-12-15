import { AppError } from './app-error.js';

/** Stable error codes used when required environment values are unavailable. */
export const ENVIRONMENT_ERROR_CODES = {
  variableMissing: 'ENVIRONMENT_VARIABLE_MISSING',
} as const;

/** Union of stable environment error codes. */
export type EnvironmentErrorCode =
  (typeof ENVIRONMENT_ERROR_CODES)[keyof typeof ENVIRONMENT_ERROR_CODES];

/** Creates a safe error for a missing required environment variable.
 *
 * @param variableName Name of the required environment variable.
 * @returns Application error that does not include the variable value.
 */
export function requiredEnvironmentVariableMissingError(
  variableName: string,
): AppError {
  return new AppError(
    `Falta la variable de entorno obligatoria: ${variableName}.`,
    ENVIRONMENT_ERROR_CODES.variableMissing,
    { context: { variableName } },
  );
}
