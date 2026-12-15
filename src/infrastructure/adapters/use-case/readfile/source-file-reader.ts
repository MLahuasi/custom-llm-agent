import { readFile } from 'node:fs/promises';

import type { SourceFile, SourceFileReader } from '../../../../application/index.js';
import { AppError } from '../../../../shared/index.js';

const SOURCE_FILE_PATH = 'data/code-review/rest-api.service.cs';

/** Reads the versioned C# example used by the Read File use case. */
export class FixedSourceFileReader implements SourceFileReader {
  /** Reads the fixed project asset without accepting a caller-provided path.
   *
   * @returns UTF-8 source content and project-relative file identity.
   */
  public async read(): Promise<SourceFile> {
    // Resolve the asset from this module so development and compiled runs do not
    // depend on the process working directory.
    const assetUrl = new URL('../../../../../data/code-review/rest-api.service.cs', import.meta.url);

    try {
      const content = await readFile(assetUrl, { encoding: 'utf8' });

      return {
        content,
        fileName: 'rest-api.service.cs',
        filePath: SOURCE_FILE_PATH,
      };
    } catch (cause: unknown) {
      // Normalize filesystem errors without exposing absolute paths or details.
      throw new AppError(
        'The source file could not be read.',
        'SOURCE_FILE_UNAVAILABLE',
        { cause },
      );
    }
  }
}
