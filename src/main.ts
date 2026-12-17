import OpenAI from "openai";
import {
  AgenticLoopRagUseCase,
  type AgenticLoopRagResult,
  IngestRagUseCase,
  RagContextService,
  ImportLlmCatalogUseCase,
  getGuardrailsConfig,
  getLlmUsageConfig,
  GuardrailsUseCase,
  GuardrailsService,
  DEFAULT_READ_FILE_MAX_INPUT_LENGTH,
  AgenticLoopUseCase,
  type AgenticLoopRagInteractionPort,
  ChatUseCase,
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
  OpenAiClient,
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
  ENVIRONMENT_VARIABLES,
  loadEnvironment,
  optionalEnv,
  getRagConfig,
  requiredEnv,
} from "./shared/index.js";

loadEnvironment();

const guardrailsConfig = getGuardrailsConfig();
const guardrails = new GuardrailsService(guardrailsConfig);
const guardrailsUseCase = new GuardrailsUseCase(guardrails, guardrailsConfig);
const limiter = new LlmUsageLimiterService(getLlmUsageConfig());
const catalog = new SqliteLlmCatalogAdapter(
  optionalEnv(ENVIRONMENT_VARIABLES.llmCatalogDbPath) ??
    "data/llm-catalog.sqlite",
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
    const config = getRagConfig();
    const apiKey = requiredEnv(ENVIRONMENT_VARIABLES.openAiApiKey);
    const embeddingClient = new OpenAiClient(
      new OpenAI({ apiKey }),
      config.embeddingModel,
      config.embeddingModel,
      undefined,
      { limiter, tracker },
    );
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
