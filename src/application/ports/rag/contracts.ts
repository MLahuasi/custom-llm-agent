/** A Markdown document loaded from the fixed RAG corpus. */
export interface RagDocument {
  /** Stable corpus-relative filename used as the citation source. */
  source: string;
  /** Complete UTF-8 Markdown document content. */
  content: string;
}

/** A chunk retained in the vector index with its source location. */
export interface RagChunk {
  /** Stable identifier assigned before persistence. */
  id: string;
  /** Text sent to the embedding provider and later used as context. */
  content: string;
  /** Corpus-relative filename used in citations. */
  source: string;
  /** Markdown section heading associated with this chunk. */
  heading: string;
  /** Zero-based position of this chunk within its source document. */
  position: number;
  /** Character count of the chunk content. */
  charCount: number;
}

/** Metadata required to verify the compatibility of a persisted RAG index. */
export interface RagIndexMetadata {
  /** Version of the RAG storage schema. */
  schemaVersion: number;
  /** Embedding model used to generate persisted vectors. */
  embeddingModel: string;
  /** Number of values in every persisted vector. */
  dimensions: number;
}

/** A chunk returned from vector search and its raw cosine distance. */
export interface RagSearchResult {
  /** Source chunk matched by the vector search. */
  chunk: RagChunk;
  /** Raw cosine distance returned by the vector index. */
  distance: number;
}

/** Summary of a successfully completed full-corpus ingestion. */
export interface RagIngestResult {
  /** Number of source documents included in the index replacement. */
  documentCount: number;
  /** Number of chunks included in the index replacement. */
  chunkCount: number;
}

/** Reads the fixed set of source documents for RAG ingestion. */
export interface RagDocumentReader {
  /** Loads the complete fixed corpus without performing persistence. */
  readDocuments(): Promise<readonly RagDocument[]>;
}

/** Reads and replaces the RAG index and searches it by embedding. */
export interface RagIndex {
  /** Reports whether the index currently contains at least one chunk. */
  hasDocuments(): Promise<boolean>;
  /** Reads the embedding model recorded for the active index. */
  getMetadata(): Promise<RagIndexMetadata>;
  /** Replaces all indexed chunks, vectors and metadata atomically. */
  replaceIndex(
    chunks: readonly RagChunk[],
    embeddings: readonly (readonly number[])[],
    metadata: RagIndexMetadata,
  ): Promise<void>;
  /** Returns the nearest chunks without converting cosine distance to a score. */
  search(
    embedding: readonly number[],
    limit: number,
  ): Promise<readonly RagSearchResult[]>;
}
