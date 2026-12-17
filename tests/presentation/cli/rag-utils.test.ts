import { describe, expect, it } from 'vitest';
import type { RagSearchResult } from '../../../src/application/index.js';
import {
  writeRagIngestResult,
  writeRagSources,
} from '../../../src/presentation/index.js';

/** Captures text emitted by one reusable RAG presentation helper. */
function capture(write: (writer: (message: string) => void) => void): string {
  const lines: string[] = [];
  write((message) => lines.push(message));
  return lines.join('');
}

describe('RAG presentation helpers', () => {
  it('lists unique citations in nearest-first order without exposing chunk content', () => {
    const results: readonly RagSearchResult[] = [
      {
        chunk: {
          id: 'a#0',
          content: 'Private passage text.',
          source: 'guide.md',
          heading: 'Setup',
          position: 0,
          charCount: 21,
        },
        distance: 0.1,
      },
      {
        chunk: {
          id: 'a#1',
          content: 'Another private passage.',
          source: 'guide.md',
          heading: 'Setup',
          position: 1,
          charCount: 24,
        },
        distance: 0.2,
      },
      {
        chunk: {
          id: 'b#0',
          content: 'Reference passage.',
          source: 'api.md',
          heading: '',
          position: 0,
          charCount: 18,
        },
        distance: 0.3,
      },
    ];

    const output = capture((write) => writeRagSources(results, write));

    expect(output).toContain('Fuentes consultadas:');
    expect(output).toContain('• guide.md — Setup');
    expect(output).toContain('• api.md — Sin sección');
    expect(output.match(/guide\.md — Setup/gu)).toHaveLength(1);
    expect(output).not.toContain('Private passage text.');
  });

  it('reports an empty result set and summarizes a successful ingestion', () => {
    const emptySources = capture((write) => writeRagSources([], write));
    const ingestion = capture((write) =>
      writeRagIngestResult({ documentCount: 3, chunkCount: 7 }, write),
    );

    expect(emptySources).toContain('no se recuperaron fragmentos');
    expect(ingestion).toContain('3 documentos, 7 fragmentos indexados');
  });
});
