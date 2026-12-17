import { AppError } from './app-error.js';

/** Stable error codes used by RAG configuration, corpus and index operations. */
export const RAG_ERROR_CODES = {
  invalidConfiguration: 'RAG_INVALID_CONFIGURATION',
  corpusUnavailable: 'RAG_CORPUS_UNAVAILABLE',
  corpusEmpty: 'RAG_CORPUS_EMPTY',
  indexUnavailable: 'RAG_INDEX_UNAVAILABLE',
  indexIncompatible: 'RAG_INDEX_INCOMPATIBLE',
  invalidEmbedding: 'RAG_INVALID_EMBEDDING',
} as const;

/** Union of stable RAG-specific error codes. */
export type RagErrorCode =
  (typeof RAG_ERROR_CODES)[keyof typeof RAG_ERROR_CODES];

/** Creates a safe error when an RAG setting is unsupported or malformed.
 *
 * @param variableName Optional name of the invalid setting.
 * @returns Application error without exposing the configured value.
 */
export function invalidRagConfigurationError(
  variableName?: string,
): AppError {
  return new AppError(
    'La configuración de RAG no es válida.',
    RAG_ERROR_CODES.invalidConfiguration,
    variableName !== undefined ? { context: { variableName } } : {},
  );
}

/** Creates a safe error when the fixed corpus cannot be read.
 *
 * @param cause Optional internal filesystem failure.
 * @returns Application error without exposing filesystem details.
 */
export function ragCorpusUnavailableError(cause?: unknown): AppError {
  return new AppError(
    'No se pudo leer el corpus de documentación RAG.',
    RAG_ERROR_CODES.corpusUnavailable,
    cause !== undefined ? { cause } : {},
  );
}

/** Creates the error raised when the fixed corpus contains no documents.
 *
 * @returns Application error with the stable empty-corpus code.
 */
export function ragCorpusEmptyError(): AppError {
  return new AppError(
    'El corpus de documentación RAG está vacío.',
    RAG_ERROR_CODES.corpusEmpty,
  );
}

/** Creates a safe error when the local RAG index cannot be accessed.
 *
 * @param cause Optional internal persistence failure.
 * @returns Application error without exposing database details.
 */
export function ragIndexUnavailableError(cause?: unknown): AppError {
  return new AppError(
    'No se pudo acceder al índice RAG.',
    RAG_ERROR_CODES.indexUnavailable,
    cause !== undefined ? { cause } : {},
  );
}

/** Creates a safe error when persisted RAG metadata is incompatible.
 *
 * @returns Application error with the stable compatibility code.
 */
export function ragIndexIncompatibleError(): AppError {
  return new AppError(
    'El índice RAG no es compatible con la configuración actual.',
    RAG_ERROR_CODES.indexIncompatible,
  );
}

/** Creates a safe error when a generated embedding is malformed.
 *
 * @returns Application error without exposing embedding values.
 */
export function ragInvalidEmbeddingError(): AppError {
  return new AppError(
    'El proveedor de embeddings devolvió un vector no válido.',
    RAG_ERROR_CODES.invalidEmbedding,
  );
}
