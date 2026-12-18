export {
  CustomToolRegistryService,
  executeRegisteredToolCalls,
} from './custom-tool-registry.js';
export {
  CREATE_ISSUE_DEFINITION,
  createIssueTool,
  type CreateIssueToolOptions,
} from './create-issue-tool.js';
export {
  SEARCH_DOCS_DEFINITION,
  createSearchDocsTool,
  type SearchDocsToolOptions,
} from './search-docs-tool.js';
export type { CustomTool, CustomToolRegistry } from './contracts.js';
