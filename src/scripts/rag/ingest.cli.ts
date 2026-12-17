import OpenAI from 'openai';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { IngestRagUseCase, LlmUsageLimiterService, getLlmUsageConfig } from '../../application/index.js';
import {
  FixedRagCorpusReader,
  OpenAiClient,
  RAG_EMBEDDING_DIMENSIONS,
  RAG_SCHEMA_VERSION,
  SqliteRagIndex,
} from '../../infrastructure/index.js';
import {
  DEFAULT_RAG_EMBEDDING_MODEL,
  ENVIRONMENT_VARIABLES,
  getRagConfig,
  handleError,
  loadEnvironment,
  optionalEnv,
  requiredEnv,
} from '../../shared/index.js';

/** Runs the reusable RAG ingestion use case as a standalone command. */
async function main(): Promise<void> {
  const scriptDirectory = dirname(fileURLToPath(import.meta.url));
  const projectRoot = resolve(scriptDirectory, '../../..');
  loadEnvironment(resolve(projectRoot, '.env'));

  let index: SqliteRagIndex | undefined;

  try {
    // Validate RAG settings and provider credentials only for this command.
    const config = getRagConfig();
    const embeddingModel =
      optionalEnv(ENVIRONMENT_VARIABLES.openAiEmbeddingModel) ??
      DEFAULT_RAG_EMBEDDING_MODEL;
    const apiKey = requiredEnv(ENVIRONMENT_VARIABLES.openAiApiKey);
    const databasePath = resolve(projectRoot, config.databasePath);
    const corpusPath = resolve(projectRoot, 'data/rag/sample_docs');
    const limiter = new LlmUsageLimiterService(getLlmUsageConfig());

    // Compose one provider client and one explicit SQLite connection for this run.
    const embeddingClient = new OpenAiClient(
      new OpenAI({ apiKey }),
      '',
      embeddingModel,
      undefined,
      { limiter },
    );
    index = new SqliteRagIndex(databasePath, embeddingModel);
    const ingestion = new IngestRagUseCase(
      new FixedRagCorpusReader(corpusPath),
      embeddingClient,
      index,
      {
        targetChunkSize: config.targetChunkSize,
        tolerance: config.chunkSizeTolerance,
        separator: config.separator,
      },
      embeddingModel,
    );

    // Report only aggregate success information, never document contents or credentials.
    const result = await ingestion.execute();
    console.log(
      `Ingesta RAG completada: ${result.documentCount} documentos, ` +
        `${result.chunkCount} fragmentos (${RAG_EMBEDDING_DIMENSIONS} dimensiones, ` +
        `esquema ${RAG_SCHEMA_VERSION}).`,
    );
  } catch (error) {
    // Use the shared safe error handler and signal command failure to automation.
    handleError(error);
    process.exitCode = 1;
  } finally {
    index?.close();
  }
}

await main();
