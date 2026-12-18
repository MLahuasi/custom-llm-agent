import type {
  EmbeddingClient,
  RagIndex,
  RagSearchResult,
} from '../../ports/index.js';
import {
  embeddingInvalidInputError,
  invalidRagConfigurationError,
  RAG_EMBEDDING_DIMENSIONS,
  ragInvalidEmbeddingError,
} from '../../../shared/index.js';

/** Retrieval output containing original vector matches and formatted evidence. */
export interface RagContextResult {
  /** Whether an indexed corpus was available for retrieval. */
  available: boolean;
  /** Matches in nearest-first order, preserving each cosine distance. */
  results: readonly RagSearchResult[];
  /** Source-labelled context ready to add to the current request. */
  context: string;
}

/** Retrieves relevant chunks and formats their source metadata as context. */
export class RagContextService {
  /**
   * Composes semantic retrieval from neutral provider and persistence ports.
   *
   * @param ragIndex Index used to check availability and search nearest chunks.
   * @param embeddingClient Provider-neutral query embedding generator.
   * @param topK Maximum number of nearest chunks to retrieve.
   */
  public constructor(
    private readonly ragIndex: RagIndex,
    private readonly embeddingClient: EmbeddingClient,
    private readonly topK: number,
  ) {
    // Reject unusable retrieval limits before any index or provider operation.
    if (!Number.isSafeInteger(topK) || topK < 1) {
      throw invalidRagConfigurationError();
    }
  }

  /**
   * Embeds a question and returns its nearest source chunks when the index exists.
   *
   * @param question Sanitized current question.
   * @returns Empty-index result without an embedding, or formatted retrieved context.
   */
  public async retrieve(
    question: string,
    topK = this.topK,
  ): Promise<RagContextResult> {
    // Avoid an embedding request when ingestion has not created usable documents.
    if (!(await this.ragIndex.hasDocuments())) {
      return { available: false, results: [], context: '' };
    }

    // Reject invalid per-call limits and blank questions before provider calls.
    if (
      !Number.isSafeInteger(topK) ||
      topK < 1 ||
      typeof question !== 'string' ||
      question.trim().length === 0
    ) {
      throw embeddingInvalidInputError();
    }

    // Generate and validate the query vector before issuing the vector search.
    const metadata = await this.ragIndex.getMetadata();
    const embedding = await this.embeddingClient.generateEmbedding(
      question,
      metadata.embeddingModel,
    );
    if (
      embedding.length !== RAG_EMBEDDING_DIMENSIONS ||
      embedding.some((value) => !Number.isFinite(value))
    ) {
      throw ragInvalidEmbeddingError();
    }

    // Keep the index's nearest-first results and raw distances unchanged.
    const results = await this.ragIndex.search(embedding, topK);
    return {
      available: true,
      results,
      context: buildRagContext(results),
    };
  }
}

/**
 * Formats retrieved chunks with explicit source and section citations.
 *
 * @param results Search results in retrieval order.
 * @returns Source-labelled evidence separated for inclusion in one request.
 */
export function buildRagContext(
  results: readonly RagSearchResult[],
): string {
  return results
    .map(({ chunk }) => {
      const heading = chunk.heading || 'Sin sección';
      return `Fuente: ${chunk.source}\nSección: ${heading}\n${chunk.content}`;
    })
    .join('\n\n---\n\n');
}
