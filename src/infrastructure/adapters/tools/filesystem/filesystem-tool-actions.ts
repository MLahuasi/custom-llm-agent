import type { FileToolOptions } from "./contracts.js";
import { FileSystemToolContext } from "./filesystem-tool-context.js";

export { EXCLUDED_DIRECTORY_NAMES } from "./filesystem-tool-context.js";

/** Validated composition boundary for read-only filesystem tool actions. */
export class FileSystemToolActions {
  /** Shared filesystem security and traversal capabilities. */
  public readonly context: FileSystemToolContext;

  /**
   * Creates filesystem actions bounded by an injected project root and limits.
   *
   * @param options Root and safety limits for the filesystem operations.
   */
  public constructor(options: FileToolOptions) {
    this.context = new FileSystemToolContext(options);
  }

  /**
   * Returns the immutable options used by the filesystem tool composition.
   *
   * @returns Validated filesystem root and safety limits.
   */
  public getOptions(): Readonly<FileToolOptions> {
    return this.context.options;
  }
}

