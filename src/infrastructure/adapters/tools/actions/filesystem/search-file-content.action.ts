import { readFile, stat } from 'node:fs/promises';

import { CUSTOM_TOOL_ERROR_CODES } from '../../../../../shared/index.js';
import type { ToolAction } from '../../../../../application/index.js';
import type {
  SearchFileContentArguments,
  SearchFileContentMatch,
  SearchFileContentResult,
} from './contracts.js';
import { FileSystemToolContext } from './filesystem-tool-context.js';

/** Searches bounded visible files for text and returns matching line context. */
export class SearchFileContentAction
  implements ToolAction<SearchFileContentArguments, SearchFileContentResult>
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
   * Searches a safe file or bounded directory traversal.
   *
   * @param argumentsValue Validated search text and optional starting path.
   * @returns Typed matches or a safe operation error.
   */
  public async execute(
    argumentsValue: SearchFileContentArguments,
  ): Promise<SearchFileContentResult> {
    try {
      // Resolve the start path before choosing a single file or bounded traversal.
      const startingPath = await this.context.resolveSafePath(
        argumentsValue.path ?? '.',
      );
      const startingStats = await stat(startingPath);
      const files = startingStats.isFile()
        ? [startingPath]
        : startingStats.isDirectory()
          ? await this.context.collectVisibleFiles(startingPath)
          : [];
      const matches: SearchFileContentMatch[] = [];

      // Skip oversized files and stop as soon as the configured match limit is met.
      for (const filePath of files) {
        const fileStats = await stat(filePath);
        if (
          !fileStats.isFile() ||
          fileStats.size > this.context.options.maxFileSize
        ) {
          continue;
        }
        const content = await readFile(filePath, { encoding: 'utf8' });
        const lines = content.split(/\r?\n/);
        for (let index = 0; index < lines.length; index += 1) {
          if (!lines[index].includes(argumentsValue.searchText)) {
            continue;
          }
          matches.push({
            filePath: await this.context.toPublicPath(filePath),
            line: index + 1,
            text: lines[index],
            context: {
              before: lines.slice(
                Math.max(0, index - this.context.options.contextLines),
                index,
              ),
              after: lines.slice(
                index + 1,
                index + 1 + this.context.options.contextLines,
              ),
            },
          });
          if (matches.length >= this.context.options.maxSearchResults) {
            break;
          }
        }
        if (matches.length >= this.context.options.maxSearchResults) {
          break;
        }
      }

      return {
        success: true,
        operation: 'search_file_content',
        searchText: argumentsValue.searchText,
        matches,
        truncated: matches.length >= this.context.options.maxSearchResults,
      };
    } catch {
      return createFailure(CUSTOM_TOOL_ERROR_CODES.executionFailed);
    }
  }
}

/**
 * Creates the established typed search_file_content error shape.
 *
 * @param code Stable safe filesystem error code.
 * @returns Typed failure result.
 */
function createFailure(code: string): SearchFileContentResult {
  return {
    success: false,
    operation: 'search_file_content',
    error: { code },
  };
}
