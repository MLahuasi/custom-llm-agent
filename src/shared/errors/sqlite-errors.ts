import { AppError } from './app-error.js';

/** Stable error codes for LLM catalog snapshot validation and SQLite storage. */
export const SQLITE_ERROR_CODES = {
  duplicateModel: 'SQLITE_DUPLICATE_MODEL',
  invalidSnapshot: 'SQLITE_INVALID_SNAPSHOT',
  invalidPrice: 'SQLITE_INVALID_PRICE',
  schemaUnsupported: 'SQLITE_SCHEMA_UNSUPPORTED',
  seedReadFailed: 'SQLITE_SEED_READ_FAILED',
} as const;

/** Union of LLM catalog SQLite error codes. */
export type SqliteErrorCode =
  (typeof SQLITE_ERROR_CODES)[keyof typeof SQLITE_ERROR_CODES];

/** Creates a safe error when a catalog identity is duplicated.
 *
 * @param lineNumber Optional CSV line where a duplicate was found.
 * @returns Application error using the canonical duplicate-model code.
 */
export function sqliteDuplicateModelError(lineNumber?: number): AppError {
  return new AppError(
    'El catálogo LLM contiene un modelo duplicado.',
    SQLITE_ERROR_CODES.duplicateModel,
    {
      ...(lineNumber !== undefined ? { context: { lineNumber } } : {}),
    },
  );
}

/** Creates a safe error when a catalog snapshot violates its invariants.
 *
 * @returns Application error with the stable snapshot-validation code.
 */
export function sqliteInvalidSnapshotError(): AppError {
  return new AppError(
    'La copia del catálogo LLM no es válida.',
    SQLITE_ERROR_CODES.invalidSnapshot,
  );
}

/** Creates a safe error when a catalog price is invalid.
 *
 * @returns Application error with the stable price-validation code.
 */
export function sqliteInvalidPriceError(): AppError {
  return new AppError(
    'El catálogo LLM contiene un precio no válido.',
    SQLITE_ERROR_CODES.invalidPrice,
  );
}

/** Creates a safe error when the database schema is newer than supported.
 *
 * @param currentVersion Database schema version found.
 * @param supportedVersion Highest supported schema version.
 * @returns Application error with schema versions in internal context.
 */
export function sqliteSchemaUnsupportedError(
  currentVersion: number,
  supportedVersion: number,
): AppError {
  return new AppError(
    'La versión de la base de datos del catálogo LLM no es compatible.',
    SQLITE_ERROR_CODES.schemaUnsupported,
    { context: { currentVersion, supportedVersion } },
  );
}

/** Creates a safe error when the versioned catalog seed cannot be read.
 *
 * @param cause Original filesystem failure.
 * @param seedPath Optional internal path associated with the seed.
 * @returns Application error without exposing filesystem details.
 */
export function sqliteSeedReadFailedError(
  cause: unknown,
  seedPath?: string,
): AppError {
  return new AppError(
    'No se pudo leer el archivo base del catálogo LLM.',
    SQLITE_ERROR_CODES.seedReadFailed,
    {
      cause,
      ...(seedPath !== undefined ? { context: { seedPath } } : {}),
    },
  );
}
