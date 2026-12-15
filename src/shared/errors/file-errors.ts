import { AppError } from './app-error.js';

/** Stable error codes used by fixed source-file reading and review. */
export const FILE_ERROR_CODES = {
  invalidConfiguration: 'READ_FILE_CONFIGURATION_INVALID',
  emptySource: 'SOURCE_FILE_EMPTY',
  sourceUnavailable: 'SOURCE_FILE_UNAVAILABLE',
} as const;

/** Union of stable file-operation error codes. */
export type FileErrorCode =
  (typeof FILE_ERROR_CODES)[keyof typeof FILE_ERROR_CODES];

/** Creates an error when the Read File input limit is invalid.
 *
 * @returns Application error with a stable file-operation code.
 */
export function readFileConfigurationInvalidError(): AppError {
  return new AppError(
    'El límite de entrada de Read File debe ser un entero positivo.',
    FILE_ERROR_CODES.invalidConfiguration,
  );
}

/** Creates an error when the fixed source asset is empty.
 *
 * @returns Application error with a stable file-operation code.
 */
export function sourceFileEmptyError(): AppError {
  return new AppError(
    'El archivo fuente está vacío y no se puede revisar.',
    FILE_ERROR_CODES.emptySource,
  );
}

/** Creates an error when the fixed source asset cannot be read.
 *
 * @param cause Original filesystem failure retained only as an internal cause.
 * @returns Application error without exposing filesystem details.
 */
export function sourceFileUnavailableError(cause: unknown): AppError {
  return new AppError(
    'No se pudo leer el archivo fuente.',
    FILE_ERROR_CODES.sourceUnavailable,
    { cause },
  );
}
