import { readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

import { CUSTOM_TOOL_ERROR_CODES } from '../../../../../shared/index.js';
import type { ToolAction } from '../../../../../application/index.js';
import type { FindFileArguments, FindFileResult } from './contracts.js';
import { FileSystemToolContext } from './filesystem-tool-context.js';

/** Finds visible files by exact basename under a safe directory. */
export class FindFileAction
  implements ToolAction<FindFileArguments, FindFileResult>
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
   * Finds exact filename matches in deterministic breadth-first order.
   *
   * @param argumentsValue Validated exact filename and optional starting path.
   * @returns Typed search result without model serialization.
   */
  public async execute(
    argumentsValue: FindFileArguments,
  ): Promise<FindFileResult> {
    try {
      // Resolve and validate the starting directory before traversal.
      const startingDirectory = await this.context.resolveSafePath(
        argumentsValue.path ?? '.',
      );
      if (!(await stat(startingDirectory)).isDirectory()) {
        return createFailure(CUSTOM_TOOL_ERROR_CODES.invalidArguments);
      }

      // Preserve breadth-first traversal, stable entry order and cycle avoidance.
      const pendingDirectories = [startingDirectory];
      const visitedDirectories = new Set<string>();
      const files: string[] = [];
      while (
        pendingDirectories.length > 0 &&
        files.length < this.context.options.maxFileResults
      ) {
        const directory = pendingDirectories.shift() as string;
        if (visitedDirectories.has(directory)) {
          continue;
        }
        visitedDirectories.add(directory);
        const entries = await readdir(directory, { withFileTypes: true });
        for (const entry of entries.sort((left, right) =>
          left.name.localeCompare(right.name),
        )) {
          if (this.context.isExcludedEntry(entry.name)) {
            continue;
          }

          const entryPath = resolve(directory, entry.name);
          let safeEntry: string;
          try {
            safeEntry = await this.context.resolveSafePath(entryPath);
          } catch {
            continue;
          }

          // Read metadata only after the child passes the root check.
          const entryStats = await stat(safeEntry);
          if (entryStats.isDirectory()) {
            pendingDirectories.push(safeEntry);
          } else if (
            entryStats.isFile() &&
            entry.name === argumentsValue.fileName
          ) {
            files.push(await this.context.toPublicPath(safeEntry));
            if (files.length >= this.context.options.maxFileResults) {
              break;
            }
          }
        }
      }

      return {
        success: true,
        operation: 'find_file',
        files,
        truncated: files.length >= this.context.options.maxFileResults,
      };
    } catch {
      return createFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/**
 * Creates the established typed find_file error shape.
 *
 * @param code Stable safe filesystem error code.
 * @returns Typed failure result.
 */
function createFailure(code: string): FindFileResult {
  return {
    success: false,
    operation: 'find_file',
    error: { code },
  };
}
