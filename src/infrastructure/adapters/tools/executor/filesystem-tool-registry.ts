import type { CustomToolRegistry } from '../../../../application/index.js';
import { CustomToolRegistryService as RegistryService } from '../../../../application/index.js';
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
