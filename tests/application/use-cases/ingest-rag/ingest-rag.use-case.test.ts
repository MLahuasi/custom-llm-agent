import {
  IngestRagUseCase,
} from '../../../../src/application/index.js';
import type {
  EmbeddingClient,
  RagChunk,
  RagDocument,
  RagDocumentReader,
  RagIndex,
  RagIndexMetadata,
} from '../../../../src/application/index.js';
import {
  DEFAULT_RAG_EMBEDDING_MODEL,
  RAG_EMBEDDING_DIMENSIONS,
  RAG_ERROR_CODES,
  RAG_SCHEMA_VERSION,
} from '../../../../src/shared/index.js';
import { describe, expect, it, vi } from 'vitest';

const chunking = { targetChunkSize: 2_000, tolerance: 0.1, separator: '##' };

/** Builds one document suitable for deterministic section chunking. */
function document(content = '## Setup\n\nInstall the package.'): RagDocument {
  return { source: 'guide.md', content };
}

/** Builds one valid vector matching the approved embedding dimensions. */
function vector(): number[] {
  return Array.from({ length: RAG_EMBEDDING_DIMENSIONS }, (_, index) =>
    index === 0 ? 1 : 0,
  );
}

/** Creates explicit ports and spies for one ingestion scenario. */
function setup(documents: readonly RagDocument[]) {
  const reader: RagDocumentReader = {
    readDocuments: vi.fn(async () => documents),
  };
  const embeddingClient: EmbeddingClient = {
    generateEmbedding: vi.fn(async () => vector()),
    generateEmbeddings: vi.fn(async (texts) => texts.map(() => vector())),
  };
  const index: RagIndex = {
    hasDocuments: vi.fn(async () => false),
    getMetadata: vi.fn(async () => ({
      schemaVersion: RAG_SCHEMA_VERSION,
      embeddingModel: DEFAULT_RAG_EMBEDDING_MODEL,
      dimensions: RAG_EMBEDDING_DIMENSIONS,
    })),
    replaceIndex: vi.fn(async () => undefined),
    search: vi.fn(async () => []),
  };
  return { reader, embeddingClient, index };
}

describe('IngestRagUseCase', () => {
  it('reads, chunks, embeds and atomically replaces the index with metadata', async () => {
    const ports = setup([document()]);
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await expect(useCase.execute()).resolves.toEqual({
      documentCount: 1,
      chunkCount: 1,
    });
    expect(ports.embeddingClient.generateEmbeddings).toHaveBeenCalledWith(
      ['## Setup\n\nInstall the package.'],
      DEFAULT_RAG_EMBEDDING_MODEL,
    );
    expect(ports.index.replaceIndex).toHaveBeenCalledWith(
      [
        {
          id: 'guide.md#0',
          content: '## Setup\n\nInstall the package.',
          source: 'guide.md',
          heading: 'Setup',
          position: 0,
          charCount: 30,
        } satisfies RagChunk,
      ],
      [vector()],
      {
        schemaVersion: RAG_SCHEMA_VERSION,
        embeddingModel: DEFAULT_RAG_EMBEDDING_MODEL,
        dimensions: RAG_EMBEDDING_DIMENSIONS,
      } satisfies RagIndexMetadata,
    );
  });

  it('uses the selected large model and persists it with the index metadata', async () => {
    const ports = setup([document()]);
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await useCase.execute('text-embedding-3-large');

    expect(ports.embeddingClient.generateEmbeddings).toHaveBeenCalledWith(
      ['## Setup\n\nInstall the package.'],
      'text-embedding-3-large',
    );
    expect(ports.index.replaceIndex).toHaveBeenCalledWith(
      expect.any(Array),
      [vector()],
      expect.objectContaining({
        embeddingModel: 'text-embedding-3-large',
        dimensions: RAG_EMBEDDING_DIMENSIONS,
      }),
    );
  });

  it('accepts an embedding model supplied by the catalog without a local allowlist', async () => {
    const ports = setup([document()]);
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await useCase.execute('catalog-added-embedding');

    expect(ports.embeddingClient.generateEmbeddings).toHaveBeenCalledWith(
      ['## Setup\n\nInstall the package.'],
      'catalog-added-embedding',
    );
    expect(ports.index.replaceIndex).toHaveBeenCalledWith(
      expect.any(Array),
      [vector()],
      expect.objectContaining({ embeddingModel: 'catalog-added-embedding' }),
    );
  });

  it('rejects an empty corpus before calling embeddings or replacing the index', async () => {
    const ports = setup([]);
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await expect(useCase.execute()).rejects.toMatchObject({
      code: RAG_ERROR_CODES.corpusEmpty,
    });
    expect(ports.embeddingClient.generateEmbeddings).not.toHaveBeenCalled();
    expect(ports.index.replaceIndex).not.toHaveBeenCalled();
  });

  it('rejects a corpus with no chunks before calling embeddings', async () => {
    const ports = setup([document(' \n\n ')]);
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await expect(useCase.execute()).rejects.toMatchObject({
      code: RAG_ERROR_CODES.corpusEmpty,
    });
    expect(ports.embeddingClient.generateEmbeddings).not.toHaveBeenCalled();
    expect(ports.index.replaceIndex).not.toHaveBeenCalled();
  });

  it('preserves the current index when embedding generation fails', async () => {
    const ports = setup([document()]);
    vi.mocked(ports.embeddingClient.generateEmbeddings).mockRejectedValue(
      new Error('provider unavailable'),
    );
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await expect(useCase.execute()).rejects.toThrow('provider unavailable');
    expect(ports.index.replaceIndex).not.toHaveBeenCalled();
  });

  it.each([
    ['wrong vector count', async () => [] as number[][]],
    ['wrong vector dimensions', async () => [[1, 0]]],
    ['non-finite vector values', async () => [[...vector().slice(0, 1), Number.NaN, ...vector().slice(2)]]],
  ])('rejects %s before requesting index replacement', async (_label, build) => {
    const ports = setup([document()]);
    vi.mocked(ports.embeddingClient.generateEmbeddings).mockImplementation(
      async () => build(),
    );
    const useCase = new IngestRagUseCase(
      ports.reader,
      ports.embeddingClient,
      ports.index,
      chunking,
    );

    await expect(useCase.execute()).rejects.toMatchObject({
      code: RAG_ERROR_CODES.invalidEmbedding,
    });
    expect(ports.index.replaceIndex).not.toHaveBeenCalled();
  });
});
