import Database from 'better-sqlite3';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  RAG_EMBEDDING_DIMENSIONS,
  RAG_SCHEMA_VERSION,
  SqliteRagIndex,
} from '../../../../../src/infrastructure/index.js';
import {
  DEFAULT_RAG_EMBEDDING_MODEL,
  RAG_ERROR_CODES,
} from '../../../../../src/shared/index.js';
import { afterEach, describe, expect, it } from 'vitest';
import type {
  RagChunk,
  RagIndexMetadata,
} from '../../../../../src/application/index.js';

const temporaryDirectories: string[] = [];
const metadata: RagIndexMetadata = {
  schemaVersion: RAG_SCHEMA_VERSION,
  embeddingModel: DEFAULT_RAG_EMBEDDING_MODEL,
  dimensions: RAG_EMBEDDING_DIMENSIONS,
};

/** Creates a unique SQLite path in a tracked temporary directory. */
async function createDatabasePath(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'rag-index-'));
  temporaryDirectories.push(directory);
  return join(directory, 'vectors.sqlite');
}

/** Creates a neutral chunk fixture with consistent metadata. */
function createChunk(id: string, content: string): RagChunk {
  return {
    id,
    content,
    source: 'guide.md',
    heading: 'Guide',
    position: 0,
    charCount: content.length,
  };
}

/** Creates a 1536-dimensional unit vector pointing at one coordinate. */
function createVector(index: number): number[] {
  const vector = Array.from({ length: RAG_EMBEDDING_DIMENSIONS }, () => 0);
  vector[index] = 1;
  return vector;
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true }),
  ));
});

describe('SqliteRagIndex', () => {
  it('stores chunks and returns nearest matches with raw cosine distance', async () => {
    const databasePath = await createDatabasePath();
    const index = new SqliteRagIndex(databasePath);

    await index.replaceIndex(
      [createChunk('first', 'First document.'), createChunk('second', 'Second document.')],
      [createVector(0), createVector(1)],
      metadata,
    );

    expect(await index.hasDocuments()).toBe(true);
    await expect(index.search(createVector(0), 1)).resolves.toEqual([
      {
        chunk: createChunk('first', 'First document.'),
        distance: expect.closeTo(0, 5),
      },
    ]);
    index.close();
    index.close();
  });

  it('rolls back a failed full replacement and preserves the previous index', async () => {
    const databasePath = await createDatabasePath();
    const index = new SqliteRagIndex(databasePath);
    const oldChunk = createChunk('old', 'Previous index.');
    await index.replaceIndex([oldChunk], [createVector(0)], metadata);

    const sabotage = new Database(databasePath);
    sabotage.exec(`
      CREATE TRIGGER reject_bad_rag_chunk
      BEFORE INSERT ON rag_chunks
      WHEN NEW.content = 'bad replacement'
      BEGIN
        SELECT RAISE(ABORT, 'test transaction rollback');
      END;
    `);
    sabotage.close();

    await expect(
      index.replaceIndex(
        [createChunk('new', 'bad replacement')],
        [createVector(1)],
        metadata,
      ),
    ).rejects.toMatchObject({ code: RAG_ERROR_CODES.indexUnavailable });
    await expect(index.search(createVector(0), 1)).resolves.toMatchObject([
      { chunk: oldChunk },
    ]);
    index.close();
  });

  it('replaces a complete index without leaving old chunks or vectors', async () => {
    const index = new SqliteRagIndex(await createDatabasePath());
    await index.replaceIndex(
      [createChunk('old', 'Old chunk.')],
      [createVector(0)],
      metadata,
    );
    await index.replaceIndex(
      [createChunk('new', 'Replacement chunk.')],
      [createVector(1)],
      metadata,
    );

    await expect(index.search(createVector(0), 5)).resolves.toMatchObject([
      { chunk: { id: 'new', content: 'Replacement chunk.' } },
    ]);
    index.close();
  });

  it('persists and reads the selected large embedding model', async () => {
    const databasePath = await createDatabasePath();
    const index = new SqliteRagIndex(databasePath);
    await index.replaceIndex(
      [createChunk('large', 'Indexed with large embeddings.')],
      [createVector(0)],
      { ...metadata, embeddingModel: 'text-embedding-3-large' },
    );

    await expect(index.getMetadata()).resolves.toEqual({
      ...metadata,
      embeddingModel: 'text-embedding-3-large',
    });
    index.close();

    const reopened = new SqliteRagIndex(databasePath);
    await expect(reopened.getMetadata()).resolves.toMatchObject({
      embeddingModel: 'text-embedding-3-large',
      dimensions: RAG_EMBEDDING_DIMENSIONS,
    });
    reopened.close();
  });

  it('rejects empty model metadata without erasing the database', async () => {
    const databasePath = await createDatabasePath();
    const index = new SqliteRagIndex(databasePath);
    await index.replaceIndex(
      [createChunk('kept', 'Keep this chunk.')],
      [createVector(0)],
      metadata,
    );
    index.close();

    const incompatible = new Database(databasePath);
    incompatible
      .prepare("UPDATE rag_index_metadata SET embedding_model = ''")
      .run();
    incompatible.close();

    expect(() => new SqliteRagIndex(databasePath)).toThrow(
      expect.objectContaining({ code: RAG_ERROR_CODES.indexIncompatible }),
    );
    const preserved = new Database(databasePath);
    expect(
      (preserved.prepare('SELECT COUNT(*) AS count FROM rag_chunks').get() as { count: number })
        .count,
    ).toBe(1);
    preserved.close();
  });

  it('rejects mismatched or malformed vectors before replacing the index', async () => {
    const index = new SqliteRagIndex(await createDatabasePath());

    await expect(
      index.replaceIndex(
        [createChunk('bad', 'Bad vector.')],
        [createVector(0).slice(0, 2)],
        metadata,
      ),
    ).rejects.toMatchObject({ code: RAG_ERROR_CODES.invalidEmbedding });
    expect(await index.hasDocuments()).toBe(false);
    index.close();
  });

  it('rejects unsupported dimensions and invalid search limits', async () => {
    const index = new SqliteRagIndex(await createDatabasePath());

    await expect(index.search(createVector(0), 0)).rejects.toMatchObject({
      code: RAG_ERROR_CODES.indexUnavailable,
    });
    await expect(
      index.replaceIndex(
        [createChunk('bad', 'Wrong metadata.')],
        [createVector(0)],
        { ...metadata, dimensions: 2 },
      ),
    ).rejects.toMatchObject({ code: RAG_ERROR_CODES.indexIncompatible });
    index.close();
  });
});
