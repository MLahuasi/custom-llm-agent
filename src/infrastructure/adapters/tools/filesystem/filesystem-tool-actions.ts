import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

import type { LlmToolCall } from "../../../../application/index.js";
import {
  CUSTOM_TOOL_ERROR_CODES,
  customToolInvalidArgumentsError,
  customToolInvalidConfigurationError,
  customToolPathRejectedError,
} from "../../../../shared/index.js";
import type { FileToolOptions } from "./contracts.js";

/** Directory names that must never be traversed by a filesystem tool. */
export const EXCLUDED_DIRECTORY_NAMES = new Set([
  "build",
  "coverage",
  "dist",
  "node_modules",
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
      typeof options.projectRoot !== "string" ||
      options.projectRoot.trim().length === 0 ||
      !isPositiveInteger(options.maxFileSize) ||
      !isPositiveInteger(options.maxSearchResults) ||
      !isPositiveInteger(options.maxFileResults) ||
      !isPositiveInteger(options.contextLines)
    ) {
      throw customToolInvalidConfigurationError();
    }

    // Normalize only the lexical root here; canonical filesystem resolution is
    // deliberately performed by the safe path resolver in the next step.
    this.options = Object.freeze({
      ...options,
      projectRoot: resolve(options.projectRoot),
    });
  }

  /**
   * Returns the immutable options used by the filesystem tool composition.
   *
   * @returns Validated filesystem root and safety limits.
   */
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
    if (typeof requestedPath !== "string" || requestedPath.includes("\0")) {
      throw customToolInvalidArgumentsError();
    }

    // Resolve the root and candidate independently so symlinks cannot move a
    // requested resource outside the configured project boundary.
    const canonicalRoot = await realpath(this.options.projectRoot);
    const candidate = resolve(this.options.projectRoot, requestedPath || ".");
    const canonicalCandidate = await realpath(candidate);
    const relativeCandidate = relative(canonicalRoot, canonicalCandidate);

    if (
      relativeCandidate === ".." ||
      relativeCandidate.startsWith(`..${sep}`) ||
      isAbsolute(relativeCandidate)
    ) {
      throw customToolPathRejectedError();
    }

    // Do not allow a caller to target an excluded path directly. Traversal
    // already skips these entries, and this keeps every operation consistent.
    if (
      relativeCandidate
        .split(sep)
        .some((segment) => this.isExcludedEntry(segment))
    ) {
      throw customToolPathRejectedError();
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
      typeof entryName !== "string" ||
      entryName.startsWith(".") ||
      EXCLUDED_DIRECTORY_NAMES.has(entryName)
    );
  }

  /**
   * Lists visible regular files directly inside a safe directory.
   *
   * @param call Provider-neutral invocation containing optional path and extension.
   * @returns JSON result safe to send back to an LLM.
   */
  public async listFiles(call: LlmToolCall): Promise<string> {
    // Validate untrusted arguments before resolving or reading any path.
    const argumentsResult = parseListFilesArguments(call?.arguments);
    if (!argumentsResult.success) {
      return serializeFailure(
        "list_files",
        CUSTOM_TOOL_ERROR_CODES.invalidArguments,
      );
    }

    try {
      // Resolve and validate the directory before reading any entries.
      const directory = await this.resolveSafePath(argumentsResult.path ?? ".");
      if (!(await stat(directory)).isDirectory()) {
        return serializeFailure(
          "list_files",
          CUSTOM_TOOL_ERROR_CODES.invalidArguments,
        );
      }

      const entries = await readdir(directory, { withFileTypes: true });
      const files: string[] = [];
      for (const entry of entries.sort((left, right) =>
        left.name.localeCompare(right.name),
      )) {
        // Hidden and dependency/build entries are never traversed or returned.
        if (this.isExcludedEntry(entry.name)) {
          continue;
        }
        if (
          argumentsResult.extension &&
          !matchesExtension(entry.name, argumentsResult.extension)
        ) {
          continue;
        }

        const entryPath = resolve(directory, entry.name);
        try {
          const safeEntry = await this.resolveSafePath(entryPath);
          if ((await stat(safeEntry)).isFile()) {
            files.push(await this.toPublicPath(safeEntry));
          }
        } catch {
          // Unsafe or unavailable entries are omitted without exposing details.
        }
        if (files.length >= this.options.maxFileResults) {
          break;
        }
      }

      return JSON.stringify({
        success: true,
        operation: "list_files",
        files,
        truncated: files.length >= this.options.maxFileResults,
      });
    } catch {
      return serializeFailure(
        "list_files",
        CUSTOM_TOOL_ERROR_CODES.executionFailed,
      );
    }
  }

  /**
   * Finds visible files by exact basename under a safe directory.
   *
   * @param call Provider-neutral invocation containing file_name and optional path.
   * @returns JSON result safe to send back to an LLM.
   */
  public async findFile(call: LlmToolCall): Promise<string> {
    // Validate untrusted arguments before resolving or traversing any path.
    const argumentsResult = parseFindFileArguments(call?.arguments);
    if (!argumentsResult.success) {
      return serializeFailure(
        "find_file",
        CUSTOM_TOOL_ERROR_CODES.invalidArguments,
      );
    }

    try {
      // Resolve and validate the starting directory before traversal.
      const startingDirectory = await this.resolveSafePath(
        argumentsResult.path ?? ".",
      );
      if (!(await stat(startingDirectory)).isDirectory()) {
        return serializeFailure(
          "find_file",
          CUSTOM_TOOL_ERROR_CODES.invalidArguments,
        );
      }

      // Traverse breadth-first while retaining canonical directories to avoid
      // repeated work and cycles through internal symlinks.
      const pendingDirectories = [startingDirectory];
      const visitedDirectories = new Set<string>();
      const files: string[] = [];
      while (
        pendingDirectories.length > 0 &&
        files.length < this.options.maxFileResults
      ) {
        // Read one safe directory and validate every child before using it.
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

          const entryPath = resolve(directory, entry.name);
          let safeEntry: string;
          try {
            safeEntry = await this.resolveSafePath(entryPath);
          } catch {
            continue;
          }

          // Resolve metadata only after the child has passed the root check.
          const entryStats = await stat(safeEntry);
          if (entryStats.isDirectory()) {
            pendingDirectories.push(safeEntry);
          } else if (
            entryStats.isFile() &&
            entry.name === argumentsResult.fileName
          ) {
            files.push(await this.toPublicPath(safeEntry));
            if (files.length >= this.options.maxFileResults) {
              break;
            }
          }
        }
      }

      return JSON.stringify({
        success: true,
        operation: "find_file",
        files,
        truncated: files.length >= this.options.maxFileResults,
      });
    } catch {
      return serializeFailure(
        "find_file",
        CUSTOM_TOOL_ERROR_CODES.executionFailed,
      );
    }
  }

  /**
   * Reads one safe UTF-8 file after checking its size and file type.
   *
   * @param call Provider-neutral invocation containing file_path.
   * @returns JSON result safe to send back to an LLM.
   */
  public async readFile(call: LlmToolCall): Promise<string> {
    // Validate untrusted arguments before resolving or reading any path.
    const argumentsResult = parseReadFileArguments(call?.arguments);
    if (!argumentsResult.success) {
      return serializeFailure(
        "read_file",
        CUSTOM_TOOL_ERROR_CODES.invalidArguments,
      );
    }

    try {
      // Resolve the target and inspect its size before reading file contents.
      const filePath = await this.resolveSafePath(argumentsResult.filePath);
      const fileStats = await stat(filePath);
      if (!fileStats.isFile()) {
        return serializeFailure(
          "read_file",
          CUSTOM_TOOL_ERROR_CODES.invalidArguments,
        );
      }
      if (fileStats.size > this.options.maxFileSize) {
        return serializeFailure(
          "read_file",
          CUSTOM_TOOL_ERROR_CODES.fileTooLarge,
        );
      }

      const content = await readFile(filePath, { encoding: "utf8" });
      return JSON.stringify({
        success: true,
        operation: "read_file",
        filePath: await this.toPublicPath(filePath),
        content,
      });
    } catch {
      return serializeFailure(
        "read_file",
        CUSTOM_TOOL_ERROR_CODES.executionFailed,
      );
    }
  }

  /**
   * Searches safe UTF-8 files and returns bounded line matches with context.
   *
   * @param call Provider-neutral invocation containing searchText and optional path.
   * @returns JSON result safe to send back to an LLM.
   */
  public async searchFileContent(call: LlmToolCall): Promise<string> {
    // Validate untrusted arguments before resolving or reading any path.
    const argumentsResult = parseSearchArguments(call?.arguments);
    if (!argumentsResult.success) {
      return serializeFailure(
        "search_file_content",
        CUSTOM_TOOL_ERROR_CODES.invalidArguments,
      );
    }

    try {
      // Resolve the starting path before deciding whether to inspect one file
      // or traverse a bounded set of visible files.
      const startingPath = await this.resolveSafePath(
        argumentsResult.path ?? ".",
      );
      const startingStats = await stat(startingPath);
      const files = startingStats.isFile()
        ? [startingPath]
        : startingStats.isDirectory()
          ? await this.collectVisibleFiles(startingPath)
          : [];
      const matches: SearchMatch[] = [];

      // Read only files that pass the configured size limit and stop at the
      // configured match limit without exposing filesystem failures.
      for (const filePath of files) {
        const fileStats = await stat(filePath);
        if (!fileStats.isFile() || fileStats.size > this.options.maxFileSize) {
          continue;
        }
        const content = await readFile(filePath, { encoding: "utf8" });
        const lines = content.split(/\r?\n/);
        for (let index = 0; index < lines.length; index += 1) {
          if (!lines[index].includes(argumentsResult.searchText)) {
            continue;
          }
          matches.push({
            filePath: await this.toPublicPath(filePath),
            line: index + 1,
            text: lines[index],
            context: {
              before: lines.slice(
                Math.max(0, index - this.options.contextLines),
                index,
              ),
              after: lines.slice(
                index + 1,
                index + 1 + this.options.contextLines,
              ),
            },
          });
          if (matches.length >= this.options.maxSearchResults) {
            break;
          }
        }
        if (matches.length >= this.options.maxSearchResults) {
          break;
        }
      }

      return JSON.stringify({
        success: true,
        operation: "search_file_content",
        searchText: argumentsResult.searchText,
        matches,
        truncated: matches.length >= this.options.maxSearchResults,
      });
    } catch {
      return serializeFailure(
        "search_file_content",
        CUSTOM_TOOL_ERROR_CODES.executionFailed,
      );
    }
  }

  /**
   * Collects visible regular files below a safe directory.
   *
   * @param startingDirectory Canonical directory from which traversal begins.
   * @returns Canonical regular file paths bounded by the configured limit.
   */
  private async collectVisibleFiles(
    startingDirectory: string,
  ): Promise<string[]> {
    // Traverse canonical directories while avoiding cycles from internal links.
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
          const safeEntry = await this.resolveSafePath(
            resolve(directory, entry.name),
          );
          const entryStats = await stat(safeEntry);
          if (entryStats.isDirectory()) {
            pendingDirectories.push(safeEntry);
          } else if (entryStats.isFile()) {
            files.push(safeEntry);
          }
        } catch {
          // Unsafe or unavailable entries are omitted without exposing details.
        }
        if (files.length >= this.options.maxFileResults) {
          break;
        }
      }
    }
    return files;
  }

  /** Converts a canonical path to a root-relative model-facing path. */
  private async toPublicPath(canonicalPath: string): Promise<string> {
    const canonicalRoot = await realpath(this.options.projectRoot);
    return (relative(canonicalRoot, canonicalPath) || ".").split(sep).join("/");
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

/**
 * Validates list_files arguments without touching the filesystem.
 *
 * @param argumentsValue Untrusted tool arguments.
 * @returns Parsed arguments or a validation failure.
 */
function parseListFilesArguments(
  argumentsValue: unknown,
): { success: true; path?: string; extension?: string } | { success: false } {
  if (
    !isArgumentsObject(argumentsValue) ||
    !hasOnlyKeys(argumentsValue, ["path", "extension"])
  ) {
    return { success: false };
  }
  const pathValue = argumentsValue.path;
  const extensionValue = argumentsValue.extension;
  if (
    (pathValue !== undefined && typeof pathValue !== "string") ||
    (extensionValue !== undefined && typeof extensionValue !== "string")
  ) {
    return { success: false };
  }
  return {
    success: true,
    path: pathValue as string | undefined,
    extension: extensionValue as string | undefined,
  };
}

/**
 * Validates find_file arguments without touching the filesystem.
 *
 * @param argumentsValue Untrusted tool arguments.
 * @returns Parsed arguments or a validation failure.
 */
function parseFindFileArguments(
  argumentsValue: unknown,
): { success: true; fileName: string; path?: string } | { success: false } {
  if (
    !isArgumentsObject(argumentsValue) ||
    !hasOnlyKeys(argumentsValue, ["file_name", "path"])
  ) {
    return { success: false };
  }
  const fileName = argumentsValue.file_name;
  const pathValue = argumentsValue.path;
  if (
    typeof fileName !== "string" ||
    fileName.trim().length === 0 ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    (pathValue !== undefined && typeof pathValue !== "string")
  ) {
    return { success: false };
  }
  return { success: true, fileName, path: pathValue as string | undefined };
}

/** A bounded model-facing content match. */
interface SearchMatch {
  /** Root-relative path of the matching file. */
  filePath: string;
  /** One-based line number containing the match. */
  line: number;
  /** Complete matching line. */
  text: string;
  /** Bounded lines immediately before and after the match. */
  context: { before: string[]; after: string[] };
}

/** Validates read_file arguments without touching the filesystem. */
function parseReadFileArguments(
  argumentsValue: unknown,
): { success: true; filePath: string } | { success: false } {
  if (
    !isArgumentsObject(argumentsValue) ||
    !hasOnlyKeys(argumentsValue, ["file_path"])
  ) {
    return { success: false };
  }
  const filePath = argumentsValue.file_path;
  return typeof filePath === "string" && filePath.trim().length > 0
    ? { success: true, filePath }
    : { success: false };
}

/** Validates search_file_content arguments without touching the filesystem. */
function parseSearchArguments(
  argumentsValue: unknown,
): { success: true; searchText: string; path?: string } | { success: false } {
  if (
    !isArgumentsObject(argumentsValue) ||
    !hasOnlyKeys(argumentsValue, ["searchText", "path"])
  ) {
    return { success: false };
  }
  const searchText = argumentsValue.searchText;
  const pathValue = argumentsValue.path;
  return typeof searchText === "string" &&
    searchText.length > 0 &&
    (pathValue === undefined || typeof pathValue === "string")
    ? { success: true, searchText, path: pathValue as string | undefined }
    : { success: false };
}

/**
 * Checks that an untrusted tool argument payload is an object shape.
 *
 * @param value Untrusted argument payload.
 * @returns Whether the payload can be read as tool arguments.
 */
function isArgumentsObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Checks that an argument object contains no unsupported keys.
 *
 * @param value Argument object to inspect.
 * @param allowedKeys Supported argument names.
 * @returns Whether every supplied key is supported.
 */
function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: string[],
): boolean {
  return Object.keys(value).every((key) => allowedKeys.includes(key));
}

/**
 * Checks an optional extension against a file basename.
 *
 * @param fileName File basename to inspect.
 * @param extension Requested extension.
 * @returns Whether the basename ends with the requested extension.
 */
function matchesExtension(fileName: string, extension: string): boolean {
  const normalizedExtension = extension.startsWith(".")
    ? extension
    : `.${extension}`;
  return fileName.endsWith(normalizedExtension);
}

/**
 * Serializes an internal operation failure without filesystem details.
 *
 * @param operation Public operation name.
 * @param code Safe application error code.
 * @returns JSON error result for the model.
 */
function serializeFailure(operation: string, code: string): string {
  return JSON.stringify({ success: false, operation, error: { code } });
}
