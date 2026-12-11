import { realpath } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import {
  CUSTOM_TOOL_ERROR_CODES,
} from '../../../../application/index.js';
import { AppError } from '../../../../shared/index.js';
import type { FileToolOptions } from './contracts.js';

/** Directory names that must never be traversed by a filesystem tool. */
export const EXCLUDED_DIRECTORY_NAMES = new Set([
  'build',
  'coverage',
  'dist',
  'node_modules',
]);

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

  /**
   * Resolves an existing path canonically and confirms it remains in the root.
   *
   * @param requestedPath Path relative to the configured project root, or an
   * absolute path that still must remain inside that root.
   * @returns Canonical path suitable for a subsequent filesystem operation.
   */
  public async resolveSafePath(requestedPath: string): Promise<string> {
    if (
      typeof requestedPath !== 'string' ||
      requestedPath.includes('\0')
    ) {
      throw new AppError(
        'The filesystem path is invalid.',
        CUSTOM_TOOL_ERROR_CODES.invalidArguments,
      );
    }

    // Resolve the root and candidate independently so symlinks cannot move a
    // requested resource outside the configured project boundary.
    const canonicalRoot = await realpath(this.options.projectRoot);
    const candidate = resolve(this.options.projectRoot, requestedPath || '.');
    const canonicalCandidate = await realpath(candidate);
    const relativeCandidate = relative(canonicalRoot, canonicalCandidate);

    if (
      relativeCandidate === '..' ||
      relativeCandidate.startsWith(`..${sep}`) ||
      isAbsolute(relativeCandidate)
    ) {
      throw new AppError(
        'The requested filesystem path is outside the project root.',
        CUSTOM_TOOL_ERROR_CODES.pathRejected,
      );
    }

    return canonicalCandidate;
  }

  /**
   * Indicates whether a directory entry is hidden or belongs to an excluded
   * dependency/build directory.
   *
   * @param entryName Basename of the directory entry.
   * @returns Whether traversal must skip the entry.
   */
  public isExcludedEntry(entryName: string): boolean {
    return (
      typeof entryName !== 'string' ||
      entryName.startsWith('.') ||
      EXCLUDED_DIRECTORY_NAMES.has(entryName)
    );
  }
}

/** Checks whether a configured safety limit is a positive integer. */
function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
