import { describe, expect, it } from 'vitest';

import { chunkDocuments } from '../../../../src/application/index.js';
import { RAG_ERROR_CODES } from '../../../../src/shared/index.js';

describe('RAG Markdown chunking', () => {
  it('preserves headings, source metadata and deterministic positions', () => {
    const chunks = chunkDocuments(
      [{
        source: 'guide.md',
        content: '# Guide\n\nIntro paragraph.\n\n## Setup\n\nInstall dependencies.',
      }],
      { targetChunkSize: 2_000, tolerance: 0.1, separator: '##' },
    );

    expect(chunks).toEqual([
      {
        id: 'guide.md#0',
        content: '# Guide\n\nIntro paragraph.',
        source: 'guide.md',
        heading: '',
        position: 0,
        charCount: '# Guide\n\nIntro paragraph.'.length,
      },
      {
        id: 'guide.md#1',
        content: '## Setup\n\nInstall dependencies.',
        source: 'guide.md',
        heading: 'Setup',
        position: 1,
        charCount: '## Setup\n\nInstall dependencies.'.length,
      },
    ]);
  });

  it('groups paragraphs with one-paragraph overlap within a section', () => {
    const chunks = chunkDocuments(
      [{
        source: 'guide.md',
        content: `## Setup\n\n${'a'.repeat(20)}\n\n${'b'.repeat(20)}\n\n${'c'.repeat(20)}`,
      }],
      { targetChunkSize: 60, tolerance: 0, separator: '##' },
    );

    expect(chunks.map((chunk) => chunk.content)).toEqual([
      `## Setup\n\n${'a'.repeat(20)}\n\n${'b'.repeat(20)}`,
      `## Setup\n\n${'b'.repeat(20)}\n\n${'c'.repeat(20)}`,
    ]);
    expect(chunks.every((chunk) => chunk.charCount === chunk.content.length)).toBe(true);
  });

  it('does not overlap paragraphs across section boundaries', () => {
    const chunks = chunkDocuments(
      [{
        source: 'guide.md',
        content: `## First\n\n${'a'.repeat(20)}\n\n## Second\n\n${'b'.repeat(20)}`,
      }],
      { targetChunkSize: 24, tolerance: 0, separator: '##' },
    );

    expect(chunks.map((chunk) => chunk.heading)).toEqual(['First', 'Second']);
    expect(chunks[1].content).not.toContain('a'.repeat(20));
  });

  it('rejects invalid chunking configuration', () => {
    expect(() =>
      chunkDocuments([], {
        targetChunkSize: 0,
        tolerance: 0.1,
        separator: '##',
      }),
    ).toThrow(expect.objectContaining({ code: RAG_ERROR_CODES.invalidConfiguration }));
  });
});
