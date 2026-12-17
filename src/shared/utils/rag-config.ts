import {
  invalidRagConfigurationError,
} from '../errors/index.js';
import { ENVIRONMENT_VARIABLES, optionalEnv } from './environment.js';

/** Default embedding model for non-interactive RAG ingestion. */
export const DEFAULT_RAG_EMBEDDING_MODEL = 'text-embedding-3-small';

/** Version of the neutral RAG index metadata contract. */
export const RAG_SCHEMA_VERSION = 1;

/** Fixed vector dimensions requested for supported RAG embedding models. */
export const RAG_EMBEDDING_DIMENSIONS = 1_536;

/** Default relative SQLite path for the local RAG index. */
export const DEFAULT_RAG_DB_PATH = 'data/rag/rag-vectors.sqlite';

/** Default maximum number of chunks retrieved for a question. */
export const DEFAULT_RAG_TOP_K = 5;

/** Default Markdown heading separator used to identify sections. */
export const DEFAULT_RAG_SEPARATOR = '##';

/** Default source-file extension accepted by the RAG corpus. */
export const DEFAULT_RAG_EXTENSION = '.md';

/** Default target chunk size measured in characters. */
export const DEFAULT_RAG_TARGET_CHUNK_SIZE = 2_000;

/** Default allowed chunk-size tolerance as a fraction of the target. */
export const DEFAULT_RAG_CHUNK_SIZE_TOLERANCE = 0.1;

/** Validated configuration consumed only by RAG operations. */
export interface RagConfig {
  /** Default model used by non-interactive RAG ingestion. */
  embeddingModel: typeof DEFAULT_RAG_EMBEDDING_MODEL;
  /** SQLite path; relative paths are resolved by the composition adapter. */
  databasePath: string;
  /** Maximum number of matching chunks retrieved for one question. */
  topK: number;
  /** Markdown heading marker that separates corpus sections. */
  separator: typeof DEFAULT_RAG_SEPARATOR;
  /** File extension accepted by the fixed corpus reader. */
  extension: typeof DEFAULT_RAG_EXTENSION;
  /** Desired chunk length measured in characters. */
  targetChunkSize: number;
  /** Permitted relative deviation from the desired chunk length. */
  chunkSizeTolerance: number;
}

/** Reads and validates RAG-specific environment configuration on demand.
 *
 * @returns Configuration for the RAG corpus, chunking and index.
 */
export function getRagConfig(): RagConfig {
  const embeddingModel =
    optionalEnv(ENVIRONMENT_VARIABLES.openAiEmbeddingModel) ??
    DEFAULT_RAG_EMBEDDING_MODEL;
  const separator =
    optionalEnv(ENVIRONMENT_VARIABLES.ragSeparator) ?? DEFAULT_RAG_SEPARATOR;
  const extension =
    optionalEnv(ENVIRONMENT_VARIABLES.ragExtension) ?? DEFAULT_RAG_EXTENSION;
  const chunkSizeTolerance = readTolerance();

  // Keep this first release intentionally constrained to its approved corpus format and model.
  if (
    embeddingModel !== DEFAULT_RAG_EMBEDDING_MODEL ||
    separator !== DEFAULT_RAG_SEPARATOR ||
    extension !== DEFAULT_RAG_EXTENSION
  ) {
    throw invalidRagConfigurationError();
  }

  return {
    embeddingModel: DEFAULT_RAG_EMBEDDING_MODEL,
    databasePath:
      optionalEnv(ENVIRONMENT_VARIABLES.ragDatabasePath) ??
      DEFAULT_RAG_DB_PATH,
    topK: readPositiveInteger(
      ENVIRONMENT_VARIABLES.ragTopK,
      DEFAULT_RAG_TOP_K,
    ),
    separator: DEFAULT_RAG_SEPARATOR,
    extension: DEFAULT_RAG_EXTENSION,
    targetChunkSize: readPositiveInteger(
      ENVIRONMENT_VARIABLES.ragTargetChunkSize,
      DEFAULT_RAG_TARGET_CHUNK_SIZE,
    ),
    chunkSizeTolerance,
  };
}

/** Reads a positive integer configuration override.
 *
 * @param name Environment variable containing the optional value.
 * @param fallback Default used when no override is supplied.
 * @returns The validated positive integer.
 */
function readPositiveInteger(name: string, fallback: number): number {
  const value = optionalEnv(name);

  // Use documented defaults when environment overrides are absent.
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);

  // Reject values that would make the retrieval or chunking configuration unusable.
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw invalidRagConfigurationError(name);
  }

  return parsed;
}

/** Reads and validates the fractional chunk-size tolerance.
 *
 * @returns The configured tolerance between zero and one, inclusive.
 */
function readTolerance(): number {
  const value = optionalEnv(ENVIRONMENT_VARIABLES.ragChunkSizeTolerance);

  // Use the agreed tolerance when there is no environment override.
  if (value === undefined) {
    return DEFAULT_RAG_CHUNK_SIZE_TOLERANCE;
  }

  const parsed = Number(value);

  // Prevent non-finite or out-of-range tolerances from affecting chunk grouping.
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    throw invalidRagConfigurationError(
      ENVIRONMENT_VARIABLES.ragChunkSizeTolerance,
    );
  }

  return parsed;
}
