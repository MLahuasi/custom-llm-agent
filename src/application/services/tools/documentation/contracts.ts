import type { RagContextService } from '../../rag/index.js';
import type { GuardrailsService } from '../../security/index.js';

/** Dependencies for guarded retrieval from the shared RAG index. */
export interface SearchDocsActionDependencies {
  /** Shared retrieval service used by the RAG use case. */
  readonly ragContext: RagContextService;
  /** Shared input validation applied before embedding generation. */
  readonly guardrails: GuardrailsService;
}

/** Validated arguments for a documentation search request. */
export interface SearchDocsArguments {
  /** Search query submitted to Guardrails and RAG. */
  readonly query: string;
  /** Effective number of excerpts to retrieve. */
  readonly topK: number;
}

/** One retrieved excerpt adapted for the model-facing result. */
export interface SearchDocsMatch {
  /** Source document name. */
  readonly source: string;
  /** Heading or the established fallback label. */
  readonly section: string;
  /** Raw cosine distance returned by retrieval. */
  readonly distance: number;
  /** Retrieved untrusted documentation excerpt. */
  readonly content: string;
}

/** Typed outcomes produced by the documentation search action. */
export type SearchDocsResult =
  | { readonly status: 'rejected'; readonly code: string }
  | { readonly status: 'empty_index' }
  | {
      readonly status: 'results';
      readonly results: readonly SearchDocsMatch[];
    }
  | { readonly status: 'failed'; readonly errorSummary: string };

/** Configured options for composing search_docs. */
export interface SearchDocsToolOptions extends SearchDocsActionDependencies {
  /** Configured RAG result count, capped to the effective maximum. */
  readonly defaultTopK: number;
}
