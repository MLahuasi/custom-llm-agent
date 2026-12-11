import { resolve } from 'node:path';

import {
  CUSTOM_TOOL_ERROR_CODES,
} from '../../../../application/index.js';
import { AppError } from '../../../../shared/index.js';
import type { FileToolOptions } from './contracts.js';

/** Validated composition boundary for read-only filesystem tool actions. */
export class FileSystemToolActions {
  private readonly options: Readonly<FileToolOptions>;

  /**
   * Creates filesystem actions bounded by an injected project root and limits.
   *
   * @param options Root and safety limits for the filesystem operations.
   */
  public constructor(options: FileToolOptions) {
    // Validate configuration before any future filesystem operation is composed.
    if (
      typeof options.projectRoot !== 'string' ||
      options.projectRoot.trim().length === 0 ||
      !isPositiveInteger(options.maxFileSize) ||
      !isPositiveInteger(options.maxSearchResults) ||
      !isPositiveInteger(options.maxFileResults) ||
      !isPositiveInteger(options.contextLines)
    ) {
      throw new AppError(
        'The filesystem tool configuration is invalid.',
        CUSTOM_TOOL_ERROR_CODES.invalidConfiguration,
      );
    }

    // Normalize only the lexical root here; canonical filesystem resolution is
    // deliberately performed by the safe path resolver in the next step.
    this.options = Object.freeze({
      ...options,
      projectRoot: resolve(options.projectRoot),
    });
  }

  /** Returns the immutable options used by the filesystem tool composition. */
  public getOptions(): Readonly<FileToolOptions> {
    return this.options;
  }
}

/** Checks whether a configured safety limit is a positive integer. */
function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
