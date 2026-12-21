/** Security limits and the project root used by filesystem custom tools. */
export interface FileToolOptions {
  /** Directory that bounds every filesystem operation. */
  projectRoot: string;
  /** Maximum readable file size in bytes. */
  maxFileSize: number;
  /** Maximum content matches returned by a search. */
  maxSearchResults: number;
  /** Maximum file entries returned by a listing or lookup. */
  maxFileResults: number;
  /** Number of surrounding lines returned for content matches. */
  contextLines: number;
}

/** Parsed optional filters accepted by the list_files tool. */
export interface ListFilesArguments {
  /** Optional directory path relative to the configured root. */
  readonly path?: string;
  /** Optional file extension filter. */
  readonly extension?: string;
}

/** Typed result returned by the list_files action before serialization. */
export type ListFilesResult =
  | {
      readonly success: true;
      readonly operation: 'list_files';
      readonly files: string[];
      readonly truncated: boolean;
    }
  | {
      readonly success: false;
      readonly operation: 'list_files';
      readonly error: { readonly code: string };
    };

/** Parsed exact-name search arguments accepted by find_file. */
export interface FindFileArguments {
  /** Exact basename to match. */
  readonly fileName: string;
  /** Optional starting directory relative to the configured root. */
  readonly path?: string;
}

/** Typed result returned by find_file before model-facing serialization. */
export type FindFileResult =
  | {
      readonly success: true;
      readonly operation: 'find_file';
      readonly files: string[];
      readonly truncated: boolean;
    }
  | {
      readonly success: false;
      readonly operation: 'find_file';
      readonly error: { readonly code: string };
    };

/** Validated root-relative file path accepted by read_file. */
export interface ReadFileArguments {
  /** File path relative to the configured root. */
  readonly filePath: string;
}

/** Typed result returned by read_file before model-facing serialization. */
export type ReadFileResult =
  | {
      readonly success: true;
      readonly operation: 'read_file';
      readonly filePath: string;
      readonly content: string;
    }
  | {
      readonly success: false;
      readonly operation: 'read_file';
      readonly error: { readonly code: string };
    };
