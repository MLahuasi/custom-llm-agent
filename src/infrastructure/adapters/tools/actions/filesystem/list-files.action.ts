import { readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

import { CUSTOM_TOOL_ERROR_CODES } from '../../../../../shared/index.js';
import type { ToolAction } from '../../../../../application/index.js';
import type { ListFilesArguments, ListFilesResult } from './contracts.js';
import { FileSystemToolContext } from './filesystem-tool-context.js';

/** Lists visible regular files directly inside a bounded directory. */
export class ListFilesAction
  implements ToolAction<ListFilesArguments, ListFilesResult>
{
  private readonly context: FileSystemToolContext;

  /**
   * Creates the action with shared filesystem security and limits.
   *
   * @param context Validated filesystem context.
   */
  public constructor(context: FileSystemToolContext) {
    this.context = context;
  }

  /**
   * Lists matching files in the existing deterministic order.
   *
   * @param argumentsValue Parsed optional path and extension.
   * @returns Typed listing result without model serialization.
   */
  public async execute(
    argumentsValue: ListFilesArguments,
  ): Promise<ListFilesResult> {
    try {
      // Resolve and validate the directory before reading any entries.
      const directory = await this.context.resolveSafePath(
        argumentsValue.path ?? '.',
      );
      if (!(await stat(directory)).isDirectory()) {
        return createFailure(CUSTOM_TOOL_ERROR_CODES.invalidArguments);
      }

      const entries = await readdir(directory, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries.sort((left, right) =>
        left.name.localeCompare(right.name),
      )) {
        // Hidden and dependency/build entries are never traversed or returned.
        if (this.context.isExcludedEntry(entry.name)) {
          continue;
        }
        if (
          argumentsValue.extension &&
          !matchesExtension(entry.name, argumentsValue.extension)
        ) {
          continue;
        }

        const entryPath = resolve(directory, entry.name);
        try {
          const safeEntry = await this.context.resolveSafePath(entryPath);
          if ((await stat(safeEntry)).isFile()) {
            files.push(await this.context.toPublicPath(safeEntry));
          }
        } catch {
          // Unsafe and unavailable entries are omitted without exposing details.
        }
        if (files.length >= this.context.options.maxFileResults) {
          break;
        }
      }

      return {
        success: true,
        operation: 'list_files',
        files,
        truncated: files.length >= this.context.options.maxFileResults,
      };
    } catch {
      return createFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/**
 * Creates the established typed list_files error shape.
 *
 * @param code Stable safe filesystem error code.
 * @returns Typed failure result.
 */
function createFailure(code: string): ListFilesResult {
  return {
    success: false,
    operation: 'list_files',
    error: { code },
  };
}

/**
 * Checks an optional extension against a file basename.
 *
 * @param fileName File basename to inspect.
 * @param extension Requested extension.
 * @returns Whether the basename ends with the requested extension.
 */
function matchesExtension(fileName: string, extension: string): boolean {
  const normalizedExtension = extension.startsWith('.')
    ? extension
    : `.${extension}`;
  return fileName.endsWith(normalizedExtension);
}
