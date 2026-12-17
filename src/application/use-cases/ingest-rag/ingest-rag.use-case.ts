import type {
  EmbeddingClient,
  RagDocumentReader,
  RagIndex,
  RagIngestResult,
} from '../../ports/index.js';
import { chunkDocuments } from '../../services/index.js';
import type { RagChunkingOptions } from '../../services/index.js';
import {
  DEFAULT_RAG_EMBEDDING_MODEL,
  RAG_EMBEDDING_DIMENSIONS,
  RAG_SCHEMA_VERSION,
  ragCorpusEmptyError,
  ragInvalidEmbeddingError,
} from '../../../shared/index.js';

/** Coordinates complete-corpus chunking, embedding and atomic index replacement. */
export class IngestRagUseCase {
  /**
   * Creates the reusable ingestion operation with explicit adapters and policy.
   *
   * @param documentReader Reader for the fixed documentation corpus.
   * @param embeddingClient Provider-neutral embedding generator.
   * @param ragIndex Persistence port for atomic full-index replacement.
   * @param chunking Chunk size and section rules.
   * @param embeddingModel Model used to build index metadata.
   */
  public constructor(
    private readonly documentReader: RagDocumentReader,
    private readonly embeddingClient: EmbeddingClient,
    private readonly ragIndex: RagIndex,
    private readonly chunking: RagChunkingOptions,
    private readonly embeddingModel = DEFAULT_RAG_EMBEDDING_MODEL,
  ) {}

  /**
   * Reads and indexes the complete fixed corpus, replacing the old index only
   * after every document has been read and every embedding has been validated.
   *
   * @param embeddingModel Model used for this ingestion; defaults to small.
   * @returns Counts for the successfully replaced index.
   */
  public async execute(
    embeddingModel = this.embeddingModel,
  ): Promise<RagIngestResult> {
    // Reject invalid model identifiers before reading documents or calling OpenAI.
    if (typeof embeddingModel !== 'string' || embeddingModel.trim().length === 0) {
      throw ragInvalidEmbeddingError();
    }
    // Read the full corpus and reject empty inputs before spending on embeddings.
    const documents = await this.documentReader.readDocuments();
    if (documents.length === 0) {
      throw ragCorpusEmptyError();
    }

    // Build a complete deterministic replacement snapshot before provider calls.
    const chunks = chunkDocuments(documents, this.chunking);
    if (chunks.length === 0) {
      throw ragCorpusEmptyError();
    }

    // Generate all vectors before persistence so provider failures keep the old index.
    const embeddings = await this.embeddingClient.generateEmbeddings(
      chunks.map(({ content }) => content),
      embeddingModel,
    );
    validateEmbeddings(embeddings, chunks.length);

    // Delegate the atomic replacement and its metadata to the persistence port.
    await this.ragIndex.replaceIndex(chunks, embeddings, {
      schemaVersion: RAG_SCHEMA_VERSION,
      embeddingModel,
      dimensions: RAG_EMBEDDING_DIMENSIONS,
    });

    return { documentCount: documents.length, chunkCount: chunks.length };
  }
}

/**
 * Validates one-to-one correspondence and approved vector shape before persistence.
 *
 * @param embeddings Vectors returned by the embedding port.
 * @param expectedCount Number of source chunks.
 * @returns Nothing when every expected vector is finite and dimensionally valid.
 */
function validateEmbeddings(
  embeddings: readonly (readonly number[])[],
  expectedCount: number,
): void {
  if (embeddings.length !== expectedCount) {
    throw ragInvalidEmbeddingError();
  }

  for (const embedding of embeddings) {
    if (
      embedding.length !== RAG_EMBEDDING_DIMENSIONS ||
      embedding.some((value) => !Number.isFinite(value))
    ) {
      throw ragInvalidEmbeddingError();
    }
  }
}
