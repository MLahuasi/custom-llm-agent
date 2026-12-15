import type { SourceFile } from './read-file-interaction.js';

/** Reads the fixed source file used by the Read File use case. */
export interface SourceFileReader {
  /** Reads the source file as UTF-8 text.
   *
   * @returns Source content with its display name and relative path.
   */
  read(): Promise<SourceFile>;
}
