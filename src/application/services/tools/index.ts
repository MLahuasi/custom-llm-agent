export {
  CustomToolRegistryService,
  executeRegisteredToolCalls,
} from './custom-tool-registry.js';
export { RegistryToolExecutor } from './registry-tool-executor.js';
export { createToolBinding } from './tool-binding.js';
export { isValidIssueDraft } from './issues/index.js';
export {
  CREATE_ISSUE_DEFINITION,
  createIssueTool,
  type CreateIssueToolOptions,
} from './create-issue-tool.js';
export {
  SEARCH_DOCS_DEFINITION,
  SearchDocsAction,
  createSearchDocsBinding,
  type SearchDocsActionDependencies,
  type SearchDocsArguments,
  type SearchDocsMatch,
  type SearchDocsResult,
  type SearchDocsToolOptions,
} from './documentation/index.js';
export type {
  CustomTool,
  CustomToolRegistry,
  ToolAction,
  ToolBinding,
} from './contracts.js';
