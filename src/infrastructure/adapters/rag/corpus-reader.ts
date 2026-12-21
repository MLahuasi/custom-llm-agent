import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

import type { RagDocument, RagDocumentReader } from '../../../application/index.js';
import { ragCorpusUnavailableError } from '../../../shared/index.js';
import { isPathContained } from '../filesystem/index.js';

/** Reads the fixed top-level Markdown corpus without following external symlinks. */
export class FixedRagCorpusReader implements RagDocumentReader {
  private readonly corpusDirectory: string;

  /**
   * Creates a corpus reader for an explicitly composed corpus directory.
   *
   * @param corpusDirectory Absolute or composition-relative path to the fixed corpus.
   */
  public constructor(corpusDirectory: string) {
    if (
      typeof corpusDirectory !== 'string' ||
      corpusDirectory.trim().length === 0
    ) {
      throw ragCorpusUnavailableError();
    }
    this.corpusDirectory = resolve(corpusDirectory);
  }

  /** Reads all top-level Markdown documents in deterministic filename order.
   *
   * @returns Complete corpus documents with corpus-relative source names.
   */
  public async readDocuments(): Promise<readonly RagDocument[]> {
    try {
      // Canonicalize the corpus root before inspecting candidate files.
      const canonicalRoot = await realpath(this.corpusDirectory);
      const entries = await readdir(canonicalRoot, { withFileTypes: true });
      const markdownEntries = entries
        .filter((entry) => entry.name.endsWith('.md'))
        .sort((left, right) => left.name.localeCompare(right.name));
      const documents: RagDocument[] = [];

      // Resolve every candidate and reject symlinks whose targets leave the corpus.
      for (const entry of markdownEntries) {
        const candidatePath = resolve(canonicalRoot, entry.name);
        const canonicalPath = await realpath(candidatePath);
        if (!isPathContained(canonicalRoot, canonicalPath)) {
          throw ragCorpusUnavailableError();
        }
        if (!(await stat(canonicalPath)).isFile()) {
          continue;
        }

        documents.push({
          source: entry.name,
          content: await readFile(canonicalPath, { encoding: 'utf8' }),
        });
      }

      return documents;
    } catch (error) {
      throw ragCorpusUnavailableError(error);
    }
  }
}
