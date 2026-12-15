import { AppError } from "./app-error.js";

/** Stable error codes used by custom-tool validation and dispatch. */
export const CUSTOM_TOOL_ERROR_CODES = {
  invalidConfiguration: "CUSTOM_TOOL_INVALID_CONFIGURATION",
  duplicateName: "CUSTOM_TOOL_DUPLICATE_NAME",
  invalidArguments: "CUSTOM_TOOL_INVALID_ARGUMENTS",
  invalidCall: "CUSTOM_TOOL_INVALID_CALL",
  executionFailed: "CUSTOM_TOOL_EXECUTION_FAILED",
  fileTooLarge: "CUSTOM_TOOL_FILE_TOO_LARGE",
  pathRejected: "CUSTOM_TOOL_PATH_REJECTED",
  unknownTool: "CUSTOM_TOOL_UNKNOWN_TOOL",
} as const;

/** Union of stable custom-tool error codes. */
export type CustomToolErrorCode =
  (typeof CUSTOM_TOOL_ERROR_CODES)[keyof typeof CUSTOM_TOOL_ERROR_CODES];

/** Creates a safe error for an invalid custom-tool configuration.
 *
 * @returns Application error with a stable custom-tool code.
 */
export function customToolInvalidConfigurationError(): AppError {
  return new AppError(
    "La configuración de las tools no es válida.",
    CUSTOM_TOOL_ERROR_CODES.invalidConfiguration,
  );
}

/** Creates a safe error when custom-tool names are duplicated.
 *
 * @returns Application error with a stable custom-tool code.
 */
export function customToolDuplicateNameError(): AppError {
  return new AppError(
    "Los nombres de las tools deben ser únicos.",
    CUSTOM_TOOL_ERROR_CODES.duplicateName,
  );
}

/** Creates a safe error when custom-tool arguments are invalid.
 *
 * @returns Application error with a stable custom-tool code.
 */
export function customToolInvalidArgumentsError(): AppError {
  return new AppError(
    "Los argumentos de la tool no son válidos.",
    CUSTOM_TOOL_ERROR_CODES.invalidArguments,
  );
}

/** Creates a safe error when a filesystem path is rejected.
 *
 * @returns Application error with a stable custom-tool code.
 */
export function customToolPathRejectedError(): AppError {
  return new AppError(
    "La ruta solicitada no está permitida.",
    CUSTOM_TOOL_ERROR_CODES.pathRejected,
  );
}
