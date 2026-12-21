import { readdir, realpath, stat } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

import {
  customToolInvalidArgumentsError,
  customToolInvalidConfigurationError,
  customToolPathRejectedError,
} from '../../../../../shared/index.js';
import { isPathContained } from '../../../filesystem/index.js';
import type { FileToolOptions } from './contracts.js';

/** Directory names that filesystem operations must never traverse. */
export const EXCLUDED_DIRECTORY_NAMES = new Set([
  'build',
  'coverage',
  'dist',
  'node_modules',
]);

/** Shared validated root, path policy and bounded traversal for filesystem actions. */
export class FileSystemToolContext {
  /** Immutable root and safety limits shared by the filesystem actions. */
  public readonly options: Readonly<FileToolOptions>;

  /**
   * Validates and normalizes the filesystem action configuration.
   *
   * @param options Project root and positive safety limits.
   */
  public constructor(options: FileToolOptions) {
    // Validate the complete composition before any operation can access disk.
    if (
      typeof options.projectRoot !== 'string' ||
      options.projectRoot.trim().length === 0 ||
      !isPositiveInteger(options.maxFileSize) ||
      !isPositiveInteger(options.maxSearchResults) ||
      !isPositiveInteger(options.maxFileResults) ||
      !isPositiveInteger(options.contextLines)
    ) {
      throw customToolInvalidConfigurationError();
    }

    this.options = Object.freeze({
      ...options,
      projectRoot: resolve(options.projectRoot),
    });
  }

  /**
   * Resolves an existing path canonically and confirms it remains in the root.
   *
   * @param requestedPath Relative path or absolute path bounded by the root.
   * @returns Canonical path suitable for a filesystem operation.
   */
  public async resolveSafePath(requestedPath: string): Promise<string> {
    if (typeof requestedPath !== 'string' || requestedPath.includes('\0')) {
      throw customToolInvalidArgumentsError();
    }

    // Resolve both sides canonically to prevent traversal through symlinks.
    const canonicalRoot = await realpath(this.options.projectRoot);
    const candidate = resolve(this.options.projectRoot, requestedPath || '.');
    const canonicalCandidate = await realpath(candidate);
    const relativeCandidate = relative(canonicalRoot, canonicalCandidate);
    if (!isPathContained(canonicalRoot, canonicalCandidate)) {
      throw customToolPathRejectedError();
    }

    // Excluded entries remain blocked when addressed directly by the caller.
    if (relativeCandidate.split(sep).some((segment) => this.isExcludedEntry(segment))) {
      throw customToolPathRejectedError();
    }

    return canonicalCandidate;
  }

  /**
   * Indicates whether traversal must skip a hidden or excluded entry.
   *
   * @param entryName Basename of a directory entry.
   * @returns Whether the entry is hidden or belongs to an excluded directory.
   */
  public isExcludedEntry(entryName: string): boolean {
    return (
      typeof entryName !== 'string' ||
      entryName.startsWith('.') ||
      EXCLUDED_DIRECTORY_NAMES.has(entryName)
    );
  }

  /**
   * Collects canonical visible files in deterministic breadth-first order.
   *
   * @param startingDirectory Canonical directory from which traversal begins.
   * @returns Canonical file paths bounded by the configured file limit.
   */
  public async collectVisibleFiles(startingDirectory: string): Promise<string[]> {
    // Keep traversal deterministic and bounded while avoiding internal symlink cycles.
    const pendingDirectories = [startingDirectory];
    const visitedDirectories = new Set<string>();
    const files: string[] = [];
    while (
      pendingDirectories.length > 0 &&
      files.length < this.options.maxFileResults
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
        if (this.isExcludedEntry(entry.name)) {
          continue;
        }
        try {
          // Validate every child before reading metadata or traversing it.
          const safeEntry = await this.resolveSafePath(resolve(directory, entry.name));
          const entryStats = await stat(safeEntry);
          if (entryStats.isDirectory()) {
            pendingDirectories.push(safeEntry);
          } else if (entryStats.isFile()) {
            files.push(safeEntry);
          }
        } catch {
          // Unsafe and unavailable entries are omitted from model-facing results.
        }
        if (files.length >= this.options.maxFileResults) {
          break;
        }
      }
    }
    return files;
  }

  /**
   * Converts a canonical path to the stable root-relative presentation format.
   *
   * @param canonicalPath Canonical path inside the configured root.
   * @returns Slash-separated root-relative path.
   */
  public async toPublicPath(canonicalPath: string): Promise<string> {
    const canonicalRoot = await realpath(this.options.projectRoot);
    return (relative(canonicalRoot, canonicalPath) || '.').split(sep).join('/');
  }
}

/**
 * Checks whether a configured safety limit is a positive integer.
 *
 * @param value Candidate limit.
 * @returns Whether the value is a positive integer.
 */
function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
