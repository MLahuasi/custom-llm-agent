import type {
  CustomTool,
  CustomToolRegistry,
  CreateIssueToolOptions,
  SearchDocsToolOptions,
} from '../../../../application/index.js';
import {
  CustomToolRegistryService,
  createToolBinding,
  createIssueBinding,
  createSearchDocsBinding,
  CreateIssueAction,
  SearchDocsAction,
} from '../../../../application/index.js';
import type { FileToolOptions } from '../actions/filesystem/index.js';
import {
  FileSystemToolContext,
  FindFileAction,
  ListFilesAction,
  ReadFileAction,
  SearchFileContentAction,
} from '../actions/filesystem/index.js';
import {
  createFindFileTool,
  createListFilesTool,
  createReadFileTool,
  createSearchFileContentTool,
} from '../definitions/filesystem/index.js';

/** Dependencies for composing the complete six-tool Dev Assistant registry. */
export interface DevAssistantToolRegistryOptions {
  /** Filesystem root and safety limits shared by the four read-only tools. */
  readonly filesystem: FileToolOptions;
  /** Existing RAG retrieval service and configured result count. */
  readonly rag: Pick<SearchDocsToolOptions, 'ragContext' | 'defaultTopK'>;
  /** Shared prompt Guardrails used before documentation embedding calls. */
  readonly guardrails: SearchDocsToolOptions['guardrails'];
  /** Confirmation interaction and fixed local issue persistence boundary. */
  readonly issue: CreateIssueToolOptions;
}

/** Composes four read-only file tools and both Dev Assistant application tools.
 *
 * @param options Existing services and limits required by all six handlers.
 * @returns One neutral registry using the established execution policy.
 */
export function createDevAssistantToolRegistry(
  options: DevAssistantToolRegistryOptions,
): CustomToolRegistry {
  // Reuse one bounded filesystem action service for all four read-only tools.
  const context = new FileSystemToolContext(options.filesystem);
  const tools: CustomTool[] = [
    createListFilesTool(new ListFilesAction(context)),
    createFindFileTool(new FindFileAction(context)),
    createReadFileTool(new ReadFileAction(context)),
    createSearchFileContentTool(
      new SearchFileContentAction(context),
    ),
    createToolBinding(
      createSearchDocsBinding({
        action: new SearchDocsAction({
          ragContext: options.rag.ragContext,
          guardrails: options.guardrails,
        }),
        defaultTopK: options.rag.defaultTopK,
      }),
    ),
    createToolBinding(
      createIssueBinding({ action: new CreateIssueAction(options.issue) }),
    ),
  ];

  // Centralize duplicate checking, dispatch and multi-call execution in application.
  return new CustomToolRegistryService(tools);
}
