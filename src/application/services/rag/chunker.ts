import type { RagChunk, RagDocument } from '../../ports/index.js';
import { invalidRagConfigurationError } from '../../../shared/index.js';

/** Configuration for deterministic paragraph-based RAG chunking. */
export interface RagChunkingOptions {
  /** Target chunk size measured in characters. */
  targetChunkSize: number;
  /** Fractional tolerance above the target size. */
  tolerance: number;
  /** Markdown heading marker that begins a new section. */
  separator: string;
}

/** Divides Markdown documents into deterministic, section-aware chunks.
 *
 * @param documents Complete documents read from the fixed corpus.
 * @param options Approved target size, tolerance and section separator.
 * @returns Chunks with source, section and positional metadata.
 */
export function chunkDocuments(
  documents: readonly RagDocument[],
  options: RagChunkingOptions,
): RagChunk[] {
  validateOptions(options);

  // Process documents and sections in input order so repeated ingestion is stable.
  const chunks: RagChunk[] = [];
  for (const document of documents) {
    const sections = splitSections(document.content, options.separator);
    let position = 0;

    // Keep overlap local to each section, never carrying paragraph text across headings.
    for (const section of sections) {
      const sectionChunks = chunkSection(
        splitParagraphs(section.content),
        section.heading,
        options.targetChunkSize,
        options.tolerance,
      );

      for (const content of sectionChunks) {
        chunks.push({
          id: `${document.source}#${position}`,
          content,
          source: document.source,
          heading: section.heading,
          position,
          charCount: content.length,
        });
        position += 1;
      }
    }
  }

  return chunks;
}

/** Splits Markdown into its preamble and level-two-heading sections.
 *
 * @param content Markdown document content.
 * @param separator Heading marker used to begin sections.
 * @returns Ordered sections retaining their heading text.
 */
function splitSections(
  content: string,
  separator: string,
): Array<{ heading: string; content: string }> {
  const escapedSeparator = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const headingPattern = new RegExp(
    `^${escapedSeparator}[ \\t]+(.+?)\\s*$`,
    'gm',
  );
  const sections: Array<{ heading: string; content: string }> = [];
  let previousEnd = 0;
  let previousHeading = '';
  let match: RegExpExecArray | null;

  // Retain each heading as section metadata and keep all following text with it.
  while ((match = headingPattern.exec(content)) !== null) {
    if (match.index > previousEnd || previousHeading.length > 0) {
      sections.push({
        heading: previousHeading,
        content: content.slice(previousEnd, match.index).trim(),
      });
    }
    previousHeading = match[1].trim();
    previousEnd = headingPattern.lastIndex;
  }

  // Include the final section or the full document when no level-two heading exists.
  if (previousEnd < content.length || sections.length === 0) {
    sections.push({
      heading: previousHeading,
      content: content.slice(previousEnd).trim(),
    });
  }

  return sections;
}

/** Splits section text into non-empty Markdown paragraphs.
 *
 * @param content Text following a section heading.
 * @returns Paragraphs in their original order.
 */
function splitParagraphs(content: string): string[] {
  return content
    .split(/\r?\n[ \t]*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

/** Groups paragraphs and carries one fitting paragraph into the next chunk.
 *
 * @param paragraphs Ordered paragraphs from one section.
 * @param heading Section heading retained in every emitted chunk.
 * @param targetChunkSize Desired maximum chunk size before tolerance.
 * @param tolerance Allowed relative overshoot of the target size.
 * @returns Chunk strings containing the section heading when present.
 */
function chunkSection(
  paragraphs: readonly string[],
  heading: string,
  targetChunkSize: number,
  tolerance: number,
): string[] {
  if (paragraphs.length === 0) {
    return [];
  }

  const maximumSize = Math.floor(targetChunkSize * (1 + tolerance));
  const chunks: string[] = [];
  let currentParagraphs: string[] = [];

  // Add paragraphs until the configured upper tolerance would be exceeded.
  for (const paragraph of paragraphs) {
    const candidate = [...currentParagraphs, paragraph];
    if (
      currentParagraphs.length > 0 &&
      renderChunk(heading, candidate).length > maximumSize
    ) {
      chunks.push(renderChunk(heading, currentParagraphs));

      // Overlap only the preceding paragraph and only when it fits the next chunk.
      const overlap = currentParagraphs[currentParagraphs.length - 1];
      currentParagraphs =
        renderChunk(heading, [overlap, paragraph]).length <= maximumSize
          ? [overlap, paragraph]
          : [paragraph];
      continue;
    }

    currentParagraphs = candidate;
  }

  // Flush the final group after every paragraph has been considered.
  if (currentParagraphs.length > 0) {
    chunks.push(renderChunk(heading, currentParagraphs));
  }

  return chunks;
}

/** Formats a chunk with its heading and paragraph separators.
 *
 * @param heading Section heading, if present.
 * @param paragraphs Paragraphs included in this chunk.
 * @returns Rendered Markdown chunk content.
 */
function renderChunk(heading: string, paragraphs: readonly string[]): string {
  const body = paragraphs.join('\n\n');
  return heading ? `## ${heading}\n\n${body}` : body;
}

/** Rejects invalid chunking settings before any document is transformed.
 *
 * @param options Candidate chunking configuration.
 * @returns Nothing when the configuration is valid.
 */
function validateOptions(options: RagChunkingOptions): void {
  if (
    !Number.isSafeInteger(options.targetChunkSize) ||
    options.targetChunkSize < 1 ||
    !Number.isFinite(options.tolerance) ||
    options.tolerance < 0 ||
    options.tolerance > 1 ||
    options.separator.trim().length === 0
  ) {
    throw invalidRagConfigurationError();
  }
}
