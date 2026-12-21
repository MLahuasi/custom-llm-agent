import { readFile, stat } from 'node:fs/promises';

import { CUSTOM_TOOL_ERROR_CODES } from '../../../../../shared/index.js';
import type { ToolAction } from '../../../../../application/index.js';
import type { ReadFileArguments, ReadFileResult } from './contracts.js';
import { FileSystemToolContext } from './filesystem-tool-context.js';

/** Reads one bounded visible UTF-8 file. */
export class ReadFileAction
  implements ToolAction<ReadFileArguments, ReadFileResult>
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
   * Reads one regular file after checking its canonical path and size.
   *
   * @param argumentsValue Validated file path.
   * @returns Typed content result or safe operation error.
   */
  public async execute(
    argumentsValue: ReadFileArguments,
  ): Promise<ReadFileResult> {
    try {
      // Resolve the target and inspect its size before reading file contents.
      const filePath = await this.context.resolveSafePath(
        argumentsValue.filePath,
      );
      const fileStats = await stat(filePath);
      if (!fileStats.isFile()) {
        return createFailure(CUSTOM_TOOL_ERROR_CODES.invalidArguments);
      }
      if (fileStats.size > this.context.options.maxFileSize) {
        return createFailure(CUSTOM_TOOL_ERROR_CODES.fileTooLarge);
      }

      return {
        success: true,
        operation: 'read_file',
        filePath: await this.context.toPublicPath(filePath),
        content: await readFile(filePath, { encoding: 'utf8' }),
      };
    } catch {
      return createFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/**
 * Creates the established typed read_file error shape.
 *
 * @param code Stable safe filesystem error code.
 * @returns Typed failure result.
 */
function createFailure(code: string): ReadFileResult {
  return {
    success: false,
    operation: 'read_file',
    error: { code },
  };
}
