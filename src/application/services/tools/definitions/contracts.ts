import type { SearchDocsActionDependencies } from '../actions/documentation/contracts.js';
import type { CreateIssueActionDependencies } from '../actions/issues/contracts.js';

/** Configured options for composing search_docs. */
export interface SearchDocsToolOptions extends SearchDocsActionDependencies {
  /** Configured RAG result count, capped to the effective maximum. */
  readonly defaultTopK: number;
}

/** Options for composing the create_issue tool binding. */
export interface CreateIssueToolOptions extends CreateIssueActionDependencies {}
