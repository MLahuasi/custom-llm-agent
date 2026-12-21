import type { CustomToolRegistry } from '../../../../application/index.js';
import { CustomToolRegistryService as RegistryService } from '../../../../application/index.js';
import type { FileToolOptions } from './contracts.js';
import { FileSystemToolActions } from './filesystem-tool-actions.js';
import { FindFileAction } from './find-file.action.js';
import { ListFilesAction } from './list-files.action.js';
import { ReadFileAction } from './read-file.action.js';
import { SearchFileContentAction } from './search-file-content.action.js';
import {
  createFindFileTool,
  createListFilesTool,
  createReadFileTool,
  createSearchFileContentTool,
} from './definitions.js';

/**
 * Composes the four read-only filesystem tools into the neutral application registry.
 *
 * @param options Filesystem root and safety limits.
 * @returns Registry exposing filesystem definitions and a neutral executor.
 */
export function createFileSystemToolRegistry(
  options: FileToolOptions,
): CustomToolRegistry {
  // Compose one bounded action service so every tool shares the same policy.
  const actions = new FileSystemToolActions(options);
  const tools = [
    createListFilesTool(new ListFilesAction(actions.context)),
    createFindFileTool(new FindFileAction(actions.context)),
    createReadFileTool(new ReadFileAction(actions.context)),
    createSearchFileContentTool(
      new SearchFileContentAction(actions.context),
    ),
  ];

  // Delegate registration, duplicate validation and execution to application.
  return new RegistryService(tools);
}
