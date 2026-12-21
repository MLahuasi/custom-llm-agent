import type { SearchDocsActionDependencies } from '../actions/documentation/contracts.js';
import type {
  CreateIssueActionDependencies,
  CreateIssueArguments,
  CreateIssueResult,
} from '../actions/issues/contracts.js';
import type {
  SearchDocsArguments,
  SearchDocsResult,
} from '../actions/documentation/contracts.js';
import type { ToolAction } from '../actions/contracts.js';

/** Configured options for composing search_docs. */
export interface SearchDocsToolOptions extends SearchDocsActionDependencies {
  /** Configured RAG result count, capped to the effective maximum. */
  readonly defaultTopK: number;
}

/** Options for composing the create_issue tool binding. */
export interface CreateIssueToolOptions extends CreateIssueActionDependencies {}

/** Binding dependencies for a pre-composed search_docs action. */
export interface SearchDocsBindingOptions {
  /** Typed action supplied by the composition root. */
  readonly action: ToolAction<SearchDocsArguments, SearchDocsResult>;
  /** Configured result count, capped to the effective maximum. */
  readonly defaultTopK: number;
}

/** Binding dependencies for a pre-composed create_issue action. */
export interface CreateIssueBindingOptions {
  /** Typed action supplied by the composition root. */
  readonly action: ToolAction<CreateIssueArguments, CreateIssueResult>;
}
