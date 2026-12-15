import { AppError } from './app-error.js';

/** Stable error codes used while reading, validating, or importing the LLM catalog. */
export const LLM_CATALOG_ERROR_CODES = {
  csvReadFailed: 'LLM_CATALOG_CSV_READ_FAILED',
  csvParseFailed: 'LLM_CATALOG_CSV_PARSE_FAILED',
  duplicateModel: 'LLM_CATALOG_DUPLICATE_MODEL',
  csvInvalidHeaders: 'LLM_CATALOG_CSV_INVALID_HEADERS',
  csvInvalidRow: 'LLM_CATALOG_CSV_INVALID_ROW',
  invalidSnapshot: 'LLM_CATALOG_INVALID_SNAPSHOT',
  invalidPrice: 'LLM_CATALOG_INVALID_PRICE',
  schemaUnsupported: 'LLM_CATALOG_SCHEMA_UNSUPPORTED',
  seedReadFailed: 'LLM_CATALOG_SEED_READ_FAILED',
} as const;

/** Union of stable LLM catalog error codes. */
export type LlmCatalogErrorCode =
  (typeof LLM_CATALOG_ERROR_CODES)[keyof typeof LLM_CATALOG_ERROR_CODES];

/** Creates a safe error when a catalog CSV cannot be read.
 *
 * @param cause Original file-system failure.
 * @param filePath Optional internal path associated with the read.
 * @returns Application error without exposing file-system details publicly.
 */
export function llmCatalogCsvReadFailedError(
  cause: unknown,
  filePath?: string,
): AppError {
  return new AppError(
    'No se pudo leer el archivo CSV del catálogo LLM.',
    LLM_CATALOG_ERROR_CODES.csvReadFailed,
    {
      cause,
      ...(filePath !== undefined ? { context: { filePath } } : {}),
    },
  );
}

/** Creates a safe error when a catalog CSV cannot be parsed.
 *
 * @param cause Original parser failure.
 * @returns Application error without exposing parser details publicly.
 */
export function llmCatalogCsvParseFailedError(cause: unknown): AppError {
  return new AppError(
    'El archivo CSV del catálogo LLM tiene una sintaxis inválida.',
    LLM_CATALOG_ERROR_CODES.csvParseFailed,
    { cause },
  );
}

/** Creates a safe error when the catalog contains a duplicate model identity.
 *
 * @param lineNumber Optional CSV line where the duplicate was found.
 * @returns Application error using the canonical duplicate-model code.
 */
export function llmCatalogDuplicateModelError(
  lineNumber?: number,
): AppError {
  return new AppError(
    'El catálogo LLM contiene un modelo duplicado.',
    LLM_CATALOG_ERROR_CODES.duplicateModel,
    {
      ...(lineNumber !== undefined ? { context: { lineNumber } } : {}),
    },
  );
}

/** Creates a safe error when the catalog CSV header is invalid.
 *
 * @param expectedHeaders Expected column names.
 * @returns Application error with the expected header list in internal context.
 */
export function llmCatalogCsvInvalidHeadersError(
  expectedHeaders: readonly string[],
): AppError {
  return new AppError(
    'La cabecera del archivo CSV del catálogo LLM no es válida.',
    LLM_CATALOG_ERROR_CODES.csvInvalidHeaders,
    { context: { expectedHeaders: [...expectedHeaders] } },
  );
}

/** Creates a safe error when one CSV row contains invalid data.
 *
 * @param lineNumber One-based source line number.
 * @param field Invalid field category.
 * @returns Application error without including CSV contents.
 */
export function llmCatalogCsvInvalidRowError(
  lineNumber: number,
  field: string,
): AppError {
  return new AppError(
    'Una fila del archivo CSV del catálogo LLM no es válida.',
    LLM_CATALOG_ERROR_CODES.csvInvalidRow,
    { context: { lineNumber, field } },
  );
}

/** Creates a safe error when a catalog snapshot violates its invariants.
 *
 * @returns Application error with the stable snapshot-validation code.
 */
export function llmCatalogInvalidSnapshotError(): AppError {
  return new AppError(
    'La copia del catálogo LLM no es válida.',
    LLM_CATALOG_ERROR_CODES.invalidSnapshot,
  );
}

/** Creates a safe error when a catalog price is invalid.
 *
 * @returns Application error with the stable price-validation code.
 */
export function llmCatalogInvalidPriceError(): AppError {
  return new AppError(
    'El catálogo LLM contiene un precio no válido.',
    LLM_CATALOG_ERROR_CODES.invalidPrice,
  );
}

/** Creates a safe error when the database schema is newer than supported.
 *
 * @param currentVersion Database schema version found.
 * @param supportedVersion Highest supported schema version.
 * @returns Application error with schema versions in internal context.
 */
export function llmCatalogSchemaUnsupportedError(
  currentVersion: number,
  supportedVersion: number,
): AppError {
  return new AppError(
    'La versión de la base de datos del catálogo LLM no es compatible.',
    LLM_CATALOG_ERROR_CODES.schemaUnsupported,
    { context: { currentVersion, supportedVersion } },
  );
}

/** Creates a safe error when the versioned catalog seed cannot be read.
 *
 * @param cause Original file-system failure.
 * @param seedPath Optional internal path associated with the seed.
 * @returns Application error without exposing file-system details publicly.
 */
export function llmCatalogSeedReadFailedError(
  cause: unknown,
  seedPath?: string,
): AppError {
  return new AppError(
    'No se pudo leer el archivo base del catálogo LLM.',
    LLM_CATALOG_ERROR_CODES.seedReadFailed,
    {
      cause,
      ...(seedPath !== undefined ? { context: { seedPath } } : {}),
    },
  );
}
