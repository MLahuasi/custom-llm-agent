import {
  buildRagContext,
  RagContextService,
} from '../../../../src/application/index.js';
import type {
  EmbeddingClient,
  RagChunk,
  RagIndex,
  RagSearchResult,
} from '../../../../src/application/index.js';
import {
  RAG_EMBEDDING_DIMENSIONS,
  RAG_ERROR_CODES,
  LLM_ERROR_CODES,
} from '../../../../src/shared/index.js';
import { describe, expect, it, vi } from 'vitest';

/** Creates a valid query vector with one non-zero component. */
function vector(): number[] {
  return Array.from({ length: RAG_EMBEDDING_DIMENSIONS }, (_, index) =>
    index === 0 ? 1 : 0,
  );
}

/** Creates a cited chunk fixture with the requested source metadata. */
function chunk(
  id: string,
  source: string,
  heading: string,
  content: string,
): RagChunk {
  return {
    id,
    content,
    source,
    heading,
    position: 0,
    charCount: content.length,
  };
}

/** Composes retrieval ports with overridable behavior for one test. */
function setup(options?: {
  available?: boolean;
  embedding?: number[];
  results?: readonly RagSearchResult[];
}) {
  const embeddingClient: EmbeddingClient = {
    generateEmbedding: vi.fn(async () => options?.embedding ?? vector()),
    generateEmbeddings: vi.fn(async () => []),
  };
  const ragIndex: RagIndex = {
    hasDocuments: vi.fn(async () => options?.available ?? true),
    getMetadata: vi.fn(async () => ({
      schemaVersion: 1,
      embeddingModel: 'text-embedding-3-large',
      dimensions: RAG_EMBEDDING_DIMENSIONS,
    })),
    replaceIndex: vi.fn(async () => undefined),
    search: vi.fn(async () => options?.results ?? []),
  };
  return { embeddingClient, ragIndex };
}

describe('RagContextService', () => {
  it('does not call embeddings or search when the index is empty', async () => {
    const ports = setup({ available: false });
    const service = new RagContextService(ports.ragIndex, ports.embeddingClient, 5);

    await expect(service.retrieve('How do I configure TaskFlow?')).resolves.toEqual({
      available: false,
      results: [],
      context: '',
    });
    expect(ports.embeddingClient.generateEmbedding).not.toHaveBeenCalled();
    expect(ports.ragIndex.search).not.toHaveBeenCalled();
  });

  it('embeds the question, requests top K and preserves raw results', async () => {
    const results: readonly RagSearchResult[] = [
      {
        chunk: chunk('readme#0', 'README.md', 'Overview', 'TaskFlow overview.'),
        distance: 0.125,
      },
      {
        chunk: chunk('api#1', 'api-reference.md', 'Tasks', 'Task endpoint.'),
        distance: 0.25,
      },
    ];
    const ports = setup({ results });
    const service = new RagContextService(ports.ragIndex, ports.embeddingClient, 2);

    const result = await service.retrieve('How do I configure TaskFlow?');

    expect(ports.embeddingClient.generateEmbedding).toHaveBeenCalledWith(
      'How do I configure TaskFlow?',
      'text-embedding-3-large',
    );
    expect(ports.ragIndex.search).toHaveBeenCalledWith(vector(), 2);
    expect(result).toEqual({
      available: true,
      results,
      context:
        'Fuente: README.md\nSección: Overview\nTaskFlow overview.' +
        '\n\n---\n\n' +
        'Fuente: api-reference.md\nSección: Tasks\nTask endpoint.',
    });
  });

  it('returns an empty context when an available index has no matches', async () => {
    const ports = setup({ results: [] });
    const service = new RagContextService(ports.ragIndex, ports.embeddingClient, 5);

    await expect(service.retrieve('A question with no matches')).resolves.toEqual({
      available: true,
      results: [],
      context: '',
    });
  });

  it('rejects malformed query vectors before index search', async () => {
    const ports = setup({ embedding: [1, 0] });
    const service = new RagContextService(ports.ragIndex, ports.embeddingClient, 5);

    await expect(service.retrieve('A question')).rejects.toMatchObject({
      code: RAG_ERROR_CODES.invalidEmbedding,
    });
    expect(ports.ragIndex.search).not.toHaveBeenCalled();
  });

  it('rejects blank questions before requesting an embedding', async () => {
    const ports = setup();
    const service = new RagContextService(ports.ragIndex, ports.embeddingClient, 5);

    await expect(service.retrieve('  ')).rejects.toMatchObject({
      code: LLM_ERROR_CODES.embeddingInvalidInput,
    });
    expect(ports.embeddingClient.generateEmbedding).not.toHaveBeenCalled();
  });

  it('rejects invalid top-K configuration at construction', () => {
    const ports = setup();

    expect(
      () => new RagContextService(ports.ragIndex, ports.embeddingClient, 0),
    ).toThrow(expect.objectContaining({ code: RAG_ERROR_CODES.invalidConfiguration }));
  });
});

describe('buildRagContext', () => {
  it('formats source and section metadata and handles chunks without headings', () => {
    expect(
      buildRagContext([
        {
          chunk: chunk('one', 'guide.md', 'Start here', 'First passage.'),
          distance: 0.1,
        },
        {
          chunk: chunk('two', 'api.md', '', 'Second passage.'),
          distance: 0.2,
        },
      ]),
    ).toBe(
      'Fuente: guide.md\nSección: Start here\nFirst passage.' +
        '\n\n---\n\n' +
        'Fuente: api.md\nSección: Sin sección\nSecond passage.',
    );
  });

  it('returns an empty string when there are no results', () => {
    expect(buildRagContext([])).toBe('');
  });
});
