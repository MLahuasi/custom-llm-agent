import type {
  RagIngestResult,
  RagSearchResult,
} from '../../../application/index.js';
import type { DisplayWrite } from './display-utils.js';

/** Presents unique source and section citations for retrieved RAG chunks.
 *
 * @param results Vector results in nearest-first order.
 * @param write Output callback receiving presentation text.
 */
export function writeRagSources(
  results: readonly RagSearchResult[],
  write: DisplayWrite,
): void {
  if (results.length === 0) {
    write('\nFuentes: no se recuperaron fragmentos documentales.\n');
    return;
  }

  // Deduplicate citations while preserving retrieval order.
  const citations = new Map<string, { source: string; heading: string }>();
  for (const { chunk } of results) {
    const key = `${chunk.source}\u0000${chunk.heading}`;
    if (!citations.has(key)) {
      citations.set(key, { source: chunk.source, heading: chunk.heading });
    }
  }

  write('\nFuentes consultadas:\n');
  for (const { source, heading } of citations.values()) {
    write(`  • ${source} — ${heading || 'Sin sección'}\n`);
  }
  write('\n');
}

/** Presents aggregate counts returned by a successful RAG ingestion.
 *
 * @param result Document and chunk counts from the ingestion use case.
 * @param write Output callback receiving presentation text.
 */
export function writeRagIngestResult(
  result: RagIngestResult,
  write: DisplayWrite,
): void {
  write(
    `\nIngesta RAG completada: ${result.documentCount} documentos, ` +
      `${result.chunkCount} fragmentos indexados.\n`,
  );
}
