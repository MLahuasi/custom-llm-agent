import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';

import type {
  RagChunk,
  RagIndex,
  RagIndexMetadata,
  RagSearchResult,
} from '../../../../application/index.js';
import {
  AppError,
  DEFAULT_RAG_EMBEDDING_MODEL,
  RAG_EMBEDDING_DIMENSIONS,
  RAG_SCHEMA_VERSION,
  ragIndexIncompatibleError,
  ragIndexUnavailableError,
  ragInvalidEmbeddingError,
} from '../../../../shared/index.js';

export { RAG_EMBEDDING_DIMENSIONS, RAG_SCHEMA_VERSION };

interface RagChunkRow {
  id: string;
  content: string;
  source: string;
  heading: string;
  position: number;
  char_count: number;
}

interface RagSearchRow extends RagChunkRow {
  distance: number;
}

interface RagMetadataRow {
  schema_version: number;
  embedding_model: string;
  dimensions: number;
}

/** Persists RAG chunks and cosine-searchable vectors in a dedicated SQLite file. */
export class SqliteRagIndex implements RagIndex {
  private readonly database!: Database.Database;
  private readonly embeddingModel!: string;
  private closed = false;

  /**
   * Opens the dedicated index database and validates its schema and model metadata.
   *
   * @param databasePath SQLite database path.
   * @param embeddingModel Embedding model expected by this index.
   */
  public constructor(
    databasePath: string,
    embeddingModel = DEFAULT_RAG_EMBEDDING_MODEL,
  ) {
    if (
      typeof databasePath !== 'string' ||
      databasePath.trim().length === 0 ||
      !isValidEmbeddingModel(embeddingModel)
    ) {
      throw ragIndexUnavailableError();
    }

    let database: Database.Database | undefined;
    try {
      // Ensure nested local paths are available before opening the SQLite file.
      mkdirSync(dirname(databasePath), { recursive: true });
      database = new Database(databasePath);
      this.database = database;
      this.embeddingModel = embeddingModel;
      sqliteVec.load(database);
      this.initializeSchema();
    } catch (error) {
      database?.close();
      if (error instanceof AppError) {
        throw error;
      }
      throw ragIndexUnavailableError(error);
    }
  }

  /** Reports whether the index currently contains at least one persisted chunk.
   *
   * @returns Whether one or more chunks are available for retrieval.
   */
  public async hasDocuments(): Promise<boolean> {
    try {
      const row = this.database
        .prepare('SELECT EXISTS(SELECT 1 FROM rag_chunks LIMIT 1) AS present')
        .get() as { present: number };
      return row.present === 1;
    } catch (error) {
      throw normalizeIndexError(error);
    }
  }

  /** Reads model compatibility metadata for the active index.
   *
   * @returns Persisted schema version, embedding model and dimensions.
   */
  public async getMetadata(): Promise<RagIndexMetadata> {
    try {
      const row = this.database.prepare(`
        SELECT schema_version, embedding_model, dimensions
        FROM rag_index_metadata WHERE id = 1
      `).get() as RagMetadataRow | undefined;
      if (!row) {
        throw ragIndexIncompatibleError();
      }
      return {
        schemaVersion: row.schema_version,
        embeddingModel: row.embedding_model,
        dimensions: row.dimensions,
      };
    } catch (error) {
      throw normalizeIndexError(error);
    }
  }

  /** Replaces chunks, vectors and model metadata in a single SQLite transaction.
   *
   * @param chunks Chunks to store.
   * @param embeddings Vectors corresponding one-to-one with chunks.
   * @param metadata Schema and model metadata for the new complete index.
   * @returns Nothing when the replacement transaction commits.
   */
  public async replaceIndex(
    chunks: readonly RagChunk[],
    embeddings: readonly (readonly number[])[],
    metadata: RagIndexMetadata,
  ): Promise<void> {
    validateReplacement(chunks, embeddings, metadata);

    try {
      // Keep deletion, document insertion, vector insertion and metadata update atomic.
      const replace = this.database.transaction(() => {
        this.database.prepare('DELETE FROM rag_vectors').run();
        this.database.prepare('DELETE FROM rag_chunks').run();

        const insertChunk = this.database.prepare(`
          INSERT INTO rag_chunks (rowid, id, content, source, heading, position, char_count)
          VALUES (@rowId, @id, @content, @source, @heading, @position, @charCount)
        `);
        const insertVector = this.database.prepare(
          'INSERT INTO rag_vectors (embedding) VALUES (?)',
        );

        // Use the generated vec0 integer key for its relational chunk row.
        chunks.forEach((chunk, index) => {
          const insertedVector = insertVector.run(
            toVectorBuffer(embeddings[index]),
          );
          insertChunk.run({
            rowId: Number(insertedVector.lastInsertRowid),
            id: chunk.id,
            content: chunk.content,
            source: chunk.source,
            heading: chunk.heading,
            position: chunk.position,
            charCount: chunk.charCount,
          });
        });

        this.database.prepare(`
          UPDATE rag_index_metadata
          SET schema_version = @schemaVersion,
              embedding_model = @embeddingModel,
              dimensions = @dimensions
          WHERE id = 1
        `).run(metadata);
      });
      replace();
    } catch (error) {
      throw normalizeIndexError(error);
    }
  }

  /** Searches the index using sqlite-vec cosine distance and preserves raw distances.
   *
   * @param embedding Query vector.
   * @param limit Maximum number of nearest chunks to return.
   * @returns Matching chunks ordered by ascending cosine distance.
   */
  public async search(
    embedding: readonly number[],
    limit: number,
  ): Promise<readonly RagSearchResult[]> {
    validateEmbedding(embedding);
    if (!Number.isSafeInteger(limit) || limit < 1) {
      throw ragIndexUnavailableError();
    }

    try {
      const rows = this.database.prepare(`
        SELECT chunks.id, chunks.content, chunks.source, chunks.heading,
               chunks.position, chunks.char_count, vectors.distance
        FROM rag_vectors AS vectors
        INNER JOIN rag_chunks AS chunks ON chunks.rowid = vectors.chunk_rowid
        WHERE vectors.embedding MATCH ? AND k = ?
        ORDER BY vectors.distance ASC
      `).all(toVectorBuffer(embedding), limit) as RagSearchRow[];

      return rows.map(mapSearchRow);
    } catch (error) {
      throw normalizeIndexError(error);
    }
  }

  /** Closes the SQLite connection explicitly and safely.
   *
   * @returns Nothing after closing the connection.
   */
  public close(): void {
    if (this.closed) {
      return;
    }
    this.database.close();
    this.closed = true;
  }

  /** Creates a new schema or verifies that an existing index is compatible. */
  private initializeSchema(): void {
    const currentVersion = Number(
      this.database.pragma('user_version', { simple: true }),
    );
    if (currentVersion === 0) {
      const existingTables = this.database.prepare(`
        SELECT name FROM sqlite_master
        WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
      `).all();
      if (existingTables.length > 0) {
        throw ragIndexIncompatibleError();
      }

      // Initialize all relational and vector tables together for a fresh database.
      const initialize = this.database.transaction(() => {
        this.database.exec(`
          CREATE TABLE rag_chunks (
            id TEXT NOT NULL UNIQUE,
            content TEXT NOT NULL,
            source TEXT NOT NULL,
            heading TEXT NOT NULL,
            position INTEGER NOT NULL,
            char_count INTEGER NOT NULL,
            PRIMARY KEY (id)
          );
          CREATE VIRTUAL TABLE rag_vectors USING vec0(
            chunk_rowid INTEGER PRIMARY KEY,
            embedding float[${RAG_EMBEDDING_DIMENSIONS}] distance_metric=cosine
          );
          CREATE TABLE rag_index_metadata (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            schema_version INTEGER NOT NULL,
            embedding_model TEXT NOT NULL,
            dimensions INTEGER NOT NULL
          );
          INSERT INTO rag_index_metadata
            (id, schema_version, embedding_model, dimensions)
          VALUES
            (1, ${RAG_SCHEMA_VERSION}, '${this.embeddingModel}', ${RAG_EMBEDDING_DIMENSIONS});
          PRAGMA user_version = ${RAG_SCHEMA_VERSION};
        `);
      });
      initialize();
      return;
    }

    // Never migrate or erase a database whose declared schema is unsupported.
    if (currentVersion !== RAG_SCHEMA_VERSION) {
      throw ragIndexIncompatibleError();
    }

    // Treat missing tables or mismatched model metadata as an incompatible index.
    const existingTableNames = new Set(
      (this.database.prepare(`
        SELECT name FROM sqlite_master WHERE type = 'table'
      `).all() as Array<{ name: string }>).map((row) => row.name),
    );
    if (
      !existingTableNames.has('rag_chunks') ||
      !existingTableNames.has('rag_vectors') ||
      !existingTableNames.has('rag_index_metadata')
    ) {
      throw ragIndexIncompatibleError();
    }

    let metadata: RagMetadataRow | undefined;
    try {
      metadata = this.database.prepare(`
        SELECT schema_version, embedding_model, dimensions
        FROM rag_index_metadata WHERE id = 1
      `).get() as RagMetadataRow | undefined;
    } catch {
      throw ragIndexIncompatibleError();
    }
    if (
      !metadata ||
      metadata.schema_version !== RAG_SCHEMA_VERSION ||
      !isValidEmbeddingModel(metadata.embedding_model) ||
      metadata.dimensions !== RAG_EMBEDDING_DIMENSIONS
    ) {
      throw ragIndexIncompatibleError();
    }
  }
}

/** Validates a complete index replacement before opening its transaction.
 *
 * @param chunks Chunks requested for persistence.
 * @param embeddings Vectors requested for persistence.
 * @param metadata Index metadata requested for persistence.
 * @param expectedModel Model configured for this adapter instance.
 * @returns Nothing when all replacement inputs agree.
 */
function validateReplacement(
  chunks: readonly RagChunk[],
  embeddings: readonly (readonly number[])[],
  metadata: RagIndexMetadata,
): void {
  if (
    metadata.schemaVersion !== RAG_SCHEMA_VERSION ||
    !isValidEmbeddingModel(metadata.embeddingModel) ||
    metadata.dimensions !== RAG_EMBEDDING_DIMENSIONS ||
    chunks.length !== embeddings.length
  ) {
    throw ragIndexIncompatibleError();
  }
  const ids = new Set<string>();
  chunks.forEach((chunk, index) => {
    if (
      !chunk.id ||
      ids.has(chunk.id) ||
      !chunk.source ||
      !chunk.heading.trim() && chunk.heading.length > 0 ||
      !Number.isSafeInteger(chunk.position) ||
      chunk.position < 0 ||
      chunk.charCount !== chunk.content.length
    ) {
      throw ragIndexUnavailableError();
    }
    ids.add(chunk.id);
    validateEmbedding(embeddings[index]);
  });
}

/** Checks whether an embedding model is supported by the fixed RAG vector schema. */
function isValidEmbeddingModel(model: string): boolean {
  return typeof model === 'string' && model.trim().length > 0;
}

/** Validates an embedding's dimension and every numeric component.
 *
 * @param embedding Candidate vector.
 * @returns Nothing when the vector is finite and correctly sized.
 */
function validateEmbedding(embedding: readonly number[]): void {
  if (
    embedding.length !== RAG_EMBEDDING_DIMENSIONS ||
    embedding.some((value) => !Number.isFinite(value))
  ) {
    throw ragInvalidEmbeddingError();
  }
}

/** Converts a neutral number array to sqlite-vec's float32 binding format.
 *
 * @param embedding Validated embedding vector.
 * @returns Float32 representation accepted by sqlite-vec.
 */
function toVectorBuffer(embedding: readonly number[]): Buffer {
  return Buffer.from(new Float32Array(embedding).buffer);
}

/** Maps one SQLite/vector row into the neutral search result contract.
 *
 * @param row SQLite row containing chunk fields and cosine distance.
 * @returns Neutral chunk and raw cosine distance.
 */
function mapSearchRow(row: RagSearchRow): RagSearchResult {
  const chunk: RagChunk = {
    id: row.id,
    content: row.content,
    source: row.source,
    heading: row.heading,
    position: row.position,
    charCount: row.char_count,
  };
  return { chunk, distance: row.distance };
}

/** Preserves stable application errors and hides raw SQLite details.
 *
 * @param error Unknown SQLite or application failure.
 * @returns Existing application error or a safe persistence error.
 */
function normalizeIndexError(error: unknown): AppError {
  return error instanceof AppError ? error : ragIndexUnavailableError(error);
}
