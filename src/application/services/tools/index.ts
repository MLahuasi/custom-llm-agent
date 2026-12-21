export {
  CustomToolRegistryService,
  executeRegisteredToolCalls,
} from './executor/index.js';
export { RegistryToolExecutor, createToolBinding } from './executor/index.js';
export {
  CREATE_ISSUE_DEFINITION,
  createIssueBinding,
  SEARCH_DOCS_DEFINITION,
  createSearchDocsBinding,
  type CreateIssueBindingOptions,
  type CreateIssueToolOptions,
  type SearchDocsBindingOptions,
  type SearchDocsToolOptions,
} from './definitions/index.js';
export {
  CreateIssueAction,
  SearchDocsAction,
  isValidIssueDraft,
} from './actions/index.js';
export type {
  CustomTool,
  CustomToolRegistry,
  ToolBinding,
} from './executor/index.js';
export type { ToolAction } from './actions/contracts.js';
export type {
  CreateIssueActionDependencies,
  CreateIssueArguments,
  CreateIssueResult,
  SearchDocsActionDependencies,
  SearchDocsArguments,
  SearchDocsMatch,
  SearchDocsResult,
} from './actions/index.js';
