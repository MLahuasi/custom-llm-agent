import type { CustomTool, LlmToolDefinition } from '../../../../application/index.js';
import { FileSystemToolActions } from './filesystem-tool-actions.js';

/** Neutral definition for the visible-file listing tool. */
export const LIST_FILES_DEFINITION: LlmToolDefinition = Object.freeze({
  name: 'list_files',
  description: 'List visible files in a project directory, optionally filtered by extension.',
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Project-relative directory path.' },
      extension: { type: 'string', description: 'Optional file extension.' },
    },
    additionalProperties: false,
  },
});

/** Neutral definition for the exact-name file search tool. */
export const FIND_FILE_DEFINITION: LlmToolDefinition = Object.freeze({
  name: 'find_file',
  description: 'Find visible files by exact filename inside a project directory.',
  inputSchema: {
    type: 'object',
    properties: {
      file_name: { type: 'string', description: 'Exact filename to find.' },
      path: { type: 'string', description: 'Project-relative directory path.' },
    },
    required: ['file_name'],
    additionalProperties: false,
  },
});

/**
 * Composes the list_files tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for listing files.
 */
export function createListFilesTool(actions: FileSystemToolActions): CustomTool {
  return { definition: LIST_FILES_DEFINITION, execute: (call) => actions.listFiles(call) };
}

/**
 * Composes the find_file tool with filesystem actions.
 *
 * @param actions Filesystem actions bounded by the composed project root.
 * @returns A neutral custom tool for finding files.
 */
export function createFindFileTool(actions: FileSystemToolActions): CustomTool {
  return { definition: FIND_FILE_DEFINITION, execute: (call) => actions.findFile(call) };
}
