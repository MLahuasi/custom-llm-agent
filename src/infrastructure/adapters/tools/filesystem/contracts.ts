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
