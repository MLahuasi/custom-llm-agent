import {
  AgenticLoopRagUseCase,
  type AgenticLoopRagResult,
  IngestRagUseCase,
  RagContextService,
  ImportLlmCatalogUseCase,
  GuardrailsUseCase,
  GuardrailsService,
  DEFAULT_READ_FILE_MAX_INPUT_LENGTH,
  AgenticLoopUseCase,
  AutomaticEvaluationUseCase,
  type AgenticLoopRagInteractionPort,
  ChatUseCase,
  ComparisonUseCase,
  DynamicModelSelectionUseCase,
  LlmSelectorService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
  ReadFileUseCase,
  SimpleCallUseCase,
  StreamingResponseUseCase,
  SystemPromptUseCase,
} from "./application/index.js";
import {
  LlmClientFactory,
  FixedSourceFileReader,
  parseLlmCatalogCsv,
  SqliteLlmCatalogAdapter,
  createFileSystemToolRegistry,
  FixedRagCorpusReader,
  createOpenAiEmbeddingClient,
  SqliteRagIndex,
} from "./infrastructure/index.js";
import {
  runMenu,
  type LoadedLlmCatalogSnapshot,
} from "./presentation/index.js";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  envs,
  loadEnvironment,
} from "./shared/index.js";

loadEnvironment();

const guardrailsConfig = {
  maxInputLength: envs.guardrails.maxInputLength,
  rateLimit: {
    maxRequest: envs.guardrails.maxRequests,
    windowMs: envs.guardrails.windowMs,
  },
};
const guardrails = new GuardrailsService(guardrailsConfig);
const guardrailsUseCase = new GuardrailsUseCase(guardrails, guardrailsConfig);
const limiter = new LlmUsageLimiterService({
  maxRequests: envs.llm.usage.maxRequests,
  windowMs: envs.llm.usage.windowMs,
});
const catalog = new SqliteLlmCatalogAdapter(
  envs.database.catalog.path,
);
const tracker = new LlmUsageTrackerService(catalog);
const selector = new LlmSelectorService(catalog);
const llmFactory = new LlmClientFactory(catalog, { limiter, tracker });
const simpleCallUseCase = new SimpleCallUseCase(guardrails, llmFactory);
const systemPromptUseCase = new SystemPromptUseCase(guardrails, llmFactory);
const streamingResponseUseCase = new StreamingResponseUseCase(
  guardrails,
  llmFactory,
);
const readFileUseCase = new ReadFileUseCase(
  guardrails,
  llmFactory,
  new FixedSourceFileReader(),
  DEFAULT_READ_FILE_MAX_INPUT_LENGTH,
);
const chatUseCase = new ChatUseCase(guardrails, llmFactory);
const comparisonUseCase = new ComparisonUseCase(guardrails, llmFactory);
const evaluationUseCase = new AutomaticEvaluationUseCase(guardrails, llmFactory);
const dynamicSelectionUseCase = new DynamicModelSelectionUseCase(
  guardrails,
  llmFactory,
);
// Resolve from this ESM module so development and compiled runs ignore process.cwd().
const mainDirectory = dirname(fileURLToPath(import.meta.url));
const sourceDirectory =
  basename(mainDirectory) === "dist"
    ? resolve(mainDirectory, "..", "src")
    : mainDirectory;
const projectRoot = resolve(sourceDirectory, "..");
const agenticLoopTools = createFileSystemToolRegistry({
  projectRoot: sourceDirectory,
  maxFileSize: 1_048_576,
  maxSearchResults: 100,
  maxFileResults: 1_000,
  contextLines: 2,
});
const agenticLoopUseCase = new AgenticLoopUseCase(
  guardrails,
  llmFactory,
  agenticLoopTools,
);
const runAgenticLoopRag = async (
  interaction: AgenticLoopRagInteractionPort,
): Promise<AgenticLoopRagResult> => {
  let ragIndex: SqliteRagIndex | undefined;

  try {
    // Validate RAG-only settings and credentials only after option 8 is selected.
    const config = {
      embeddingModel: envs.rag.embeddingModel,
      databasePath: envs.database.rag.path,
      topK: envs.rag.topK,
      separator: envs.rag.separator,
      extension: envs.rag.extension,
      targetChunkSize: envs.rag.targetChunkSize,
      chunkSizeTolerance: envs.rag.chunkSizeTolerance,
    };
    const apiKey = envs.providers.openai.requiredApiKey;
    const embeddingClient = createOpenAiEmbeddingClient({
      apiKey,
      embeddingModel: config.embeddingModel,
      dependencies: { limiter, tracker },
    });
    ragIndex = new SqliteRagIndex(
      resolve(projectRoot, config.databasePath),
      config.embeddingModel,
    );
    const corpusReader = new FixedRagCorpusReader(
      resolve(projectRoot, "data/rag/sample_docs"),
    );
    const ingestion = new IngestRagUseCase(
      corpusReader,
      embeddingClient,
      ragIndex,
      {
        targetChunkSize: config.targetChunkSize,
        tolerance: config.chunkSizeTolerance,
        separator: config.separator,
      },
      config.embeddingModel,
    );
    const ragContext = new RagContextService(
      ragIndex,
      embeddingClient,
      config.topK,
    );
    const useCase = new AgenticLoopRagUseCase(
      guardrails,
      llmFactory,
      ragContext,
      ingestion,
    );
    return await useCase.execute(interaction);
  } finally {
    // Keep the RAG database connection scoped to the selected session.
    ragIndex?.close();
  }
};
const catalogImporter = new ImportLlmCatalogUseCase(catalog);

const loadCatalogSnapshot = async (
  path: string,
): Promise<LoadedLlmCatalogSnapshot> => {
  const content = await readFile(path, "utf8");
  const csvRows = parseLlmCatalogCsv(content);

  return {
    rows: csvRows.map((row) => ({
      provider: row.provider,
      model: row.model,
      type: row.type,
      inputPricePerMillion: row.inputPricePerMillion,
      outputPricePerMillion: row.outputPricePerMillion,
      toolCalling: row.toolCalling,
    })),
    contentHash: createHash("sha256").update(content, "utf8").digest("hex"),
  };
};

try {
  await runMenu({
    guardrailsUseCase,
    simpleCallUseCase,
    systemPromptUseCase,
    streamingResponseUseCase,
    readFileUseCase,
    chatUseCase,
    comparisonUseCase,
    evaluationUseCase,
    dynamicSelectionUseCase,
    agenticLoopUseCase,
    runAgenticLoopRag,
    selector,
    limiter,
    tracker,
    catalogMaintenance: {
      importer: catalogImporter,
      loadSnapshot: loadCatalogSnapshot,
    },
  });
} finally {
  catalog.close();
}
