import type { CustomToolRegistry } from '../../../../application/index.js';
import { CustomToolRegistryService as RegistryService } from '../../../../application/index.js';
import type { FileToolOptions } from './contracts.js';
import { FileSystemToolContext } from './filesystem-tool-context.js';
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
  const context = new FileSystemToolContext(options);
  const tools = [
    createListFilesTool(new ListFilesAction(context)),
    createFindFileTool(new FindFileAction(context)),
    createReadFileTool(new ReadFileAction(context)),
    createSearchFileContentTool(
      new SearchFileContentAction(context),
    ),
  ];

  // Delegate registration, duplicate validation and execution to application.
  return new RegistryService(tools);
}
