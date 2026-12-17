import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { FixedRagCorpusReader } from '../../../../src/infrastructure/index.js';
import { RAG_ERROR_CODES } from '../../../../src/shared/index.js';
import { afterEach, describe, expect, it } from 'vitest';

const temporaryDirectories: string[] = [];

/** Creates and tracks a temporary root for corpus reader tests. */
async function createTemporaryDirectory(prefix: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), prefix));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true }),
  ));
});

describe('FixedRagCorpusReader', () => {
  it('reads top-level Markdown files in filename order only', async () => {
    const corpus = await createTemporaryDirectory('rag-corpus-');
    await mkdir(join(corpus, 'nested'));
    await writeFile(join(corpus, 'z-last.md'), 'Last document.', 'utf8');
    await writeFile(join(corpus, 'a-first.md'), 'First document.', 'utf8');
    await writeFile(join(corpus, 'ignore.txt'), 'Not Markdown.', 'utf8');
    await writeFile(join(corpus, 'nested', 'nested.md'), 'Not top-level.', 'utf8');

    const documents = await new FixedRagCorpusReader(corpus).readDocuments();

    expect(documents).toEqual([
      { source: 'a-first.md', content: 'First document.' },
      { source: 'z-last.md', content: 'Last document.' },
    ]);
  });

  it('rejects a Markdown symlink that escapes the corpus root', async () => {
    if (process.platform === 'win32') {
      return;
    }
    const corpus = await createTemporaryDirectory('rag-corpus-');
    const outside = await createTemporaryDirectory('rag-outside-');
    await writeFile(join(outside, 'outside.md'), 'Outside corpus.', 'utf8');
    await symlink(join(outside, 'outside.md'), join(corpus, 'linked.md'));

    await expect(new FixedRagCorpusReader(corpus).readDocuments()).rejects.toMatchObject({
      code: RAG_ERROR_CODES.corpusUnavailable,
    });
  });

  it('maps unavailable corpus paths to the stable safe error', async () => {
    const missing = join(await createTemporaryDirectory('rag-corpus-'), 'missing');

    await expect(new FixedRagCorpusReader(missing).readDocuments()).rejects.toMatchObject({
      code: RAG_ERROR_CODES.corpusUnavailable,
    });
  });
});
