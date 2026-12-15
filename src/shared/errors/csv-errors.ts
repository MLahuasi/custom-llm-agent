import { AppError } from './app-error.js';

/** Stable error codes for reading and validating the LLM catalog CSV. */
export const CSV_ERROR_CODES = {
  readFailed: 'CSV_READ_FAILED',
  parseFailed: 'CSV_PARSE_FAILED',
  invalidHeaders: 'CSV_INVALID_HEADERS',
  invalidRow: 'CSV_INVALID_ROW',
} as const;

/** Union of LLM catalog CSV error codes. */
export type CsvErrorCode =
  (typeof CSV_ERROR_CODES)[keyof typeof CSV_ERROR_CODES];

/** Creates a safe error when the catalog CSV cannot be read.
 *
 * @param cause Original filesystem failure.
 * @param filePath Optional internal path associated with the read.
 * @returns Application error without exposing filesystem details.
 */
export function csvReadFailedError(
  cause: unknown,
  filePath?: string,
): AppError {
  return new AppError(
    'No se pudo leer el archivo CSV del catálogo LLM.',
    CSV_ERROR_CODES.readFailed,
    {
      cause,
      ...(filePath !== undefined ? { context: { filePath } } : {}),
    },
  );
}

/** Creates a safe error when the catalog CSV cannot be parsed.
 *
 * @param cause Original parser failure.
 * @returns Application error without exposing parser details.
 */
export function csvParseFailedError(cause: unknown): AppError {
  return new AppError(
    'El archivo CSV del catálogo LLM tiene una sintaxis inválida.',
    CSV_ERROR_CODES.parseFailed,
    { cause },
  );
}

/** Creates a safe error when the catalog CSV header is invalid.
 *
 * @param expectedHeaders Expected column names.
 * @returns Application error with expected headers in internal context.
 */
export function csvInvalidHeadersError(
  expectedHeaders: readonly string[],
): AppError {
  return new AppError(
    'La cabecera del archivo CSV del catálogo LLM no es válida.',
    CSV_ERROR_CODES.invalidHeaders,
    { context: { expectedHeaders: [...expectedHeaders] } },
  );
}

/** Creates a safe error when a catalog CSV row contains invalid data.
 *
 * @param lineNumber One-based source line number.
 * @param field Invalid field category.
 * @returns Application error without including CSV contents.
 */
export function csvInvalidRowError(
  lineNumber: number,
  field: string,
): AppError {
  return new AppError(
    'Una fila del archivo CSV del catálogo LLM no es válida.',
    CSV_ERROR_CODES.invalidRow,
    { context: { lineNumber, field } },
  );
}
