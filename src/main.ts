import {
  AgenticLoopRagUseCase,
  type AgenticLoopRagResult,
  DevAssistantUseCase,
  IngestRagUseCase,
  RagContextService,
  ImportLlmCatalogUseCase,
  GuardrailsUseCase,
  GuardrailsService,
  DEFAULT_READ_FILE_MAX_INPUT_LENGTH,
  AgenticLoopUseCase,
  AutomaticEvaluationUseCase,
  type AgenticLoopRagInteractionPort,
  type LlmSelection,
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
  createDevAssistantToolRegistry,
  MarkdownIssuePersistenceAdapter,
  FixedRagCorpusReader,
  createOpenAiEmbeddingClient,
  SqliteRagIndex,
} from "./infrastructure/index.js";
import {
  runMenu,
  runDevAssistantMenu,
  DevAssistantCliInteraction,
  type DevAssistantMenuRunner,
  type DevAssistantCliSession,
  type LoadedLlmCatalogSnapshot,
} from "./presentation/index.js";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  invalidRagConfigurationError,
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
const devAssistantLimiter = new LlmUsageLimiterService({
  maxRequests: 40,
  windowMs: envs.llm.usage.windowMs,
});
const catalog = new SqliteLlmCatalogAdapter(
  envs.database.catalog.path,
);
const tracker = new LlmUsageTrackerService(catalog);
const selector = new LlmSelectorService(catalog);
const llmFactory = new LlmClientFactory(catalog, { limiter, tracker });
const devAssistantLlmFactory = new LlmClientFactory(catalog, {
  limiter: devAssistantLimiter,
  tracker,
});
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
  let runtime: RagRuntime | undefined;

  try {
    // Validate RAG-only settings and credentials only after option 8 is selected.
    const config = readRagRuntimeConfig();
    const apiKey = envs.providers.openai.requiredApiKey;
    runtime = createRagRuntime(config, apiKey, config.embeddingModel);
    const useCase = new AgenticLoopRagUseCase(
      guardrails,
      llmFactory,
      runtime.ragContext,
      runtime.ingestion,
    );
    return await useCase.execute(interaction);
  } finally {
    // Keep the RAG database connection scoped to the selected session.
    runtime?.ragIndex.close();
  }
};
const runDevAssistant: DevAssistantMenuRunner = async (dependencies) => {
  // Validate all shared RAG settings and OpenAI credentials before model selection.
  const config = readRagRuntimeConfig();
  const apiKey = envs.providers.openai.requiredApiKey;
  let runtime: RagRuntime | undefined;

  try {
    return await runDevAssistantMenu({
      ...dependencies,
      limiter: devAssistantLimiter,
      initializeSession: async (
        selection: LlmSelection,
      ): Promise<DevAssistantCliSession> => {
        // The shared index accepts only the currently approved small embedding model.
        if (
          selection.provider !== "openai" ||
          selection.model !== config.embeddingModel
        ) {
          throw invalidRagConfigurationError();
        }

        // Open the same index and create the shared ingestion/retrieval services.
        runtime = createRagRuntime(
          config,
          apiKey,
          selection.model,
          devAssistantLimiter,
        );
        const issuePersistence = new MarkdownIssuePersistenceAdapter(projectRoot);
        const issueInteraction = new DevAssistantCliInteraction({
          ...dependencies,
          output: dependencies.output,
          embeddingSelection: selection,
        });
        const tools = createDevAssistantToolRegistry({
          filesystem: {
            projectRoot: sourceDirectory,
            maxFileSize: 1_048_576,
            maxSearchResults: 100,
            maxFileResults: 1_000,
            contextLines: 2,
          },
          rag: {
            ragContext: runtime.ragContext,
            defaultTopK: config.topK,
          },
          guardrails,
          issue: {
            interaction: {
              confirmIssue: (issue) => issueInteraction.confirmIssue(issue),
              writeIssueCreated: (receipt) =>
                issueInteraction.writeIssueCreated(receipt),
            },
            persistence: issuePersistence,
          },
        });
        return {
          useCase: new DevAssistantUseCase(
            guardrails,
            devAssistantLlmFactory,
            tools,
          ),
          ingestion: runtime.ingestion,
          ragIndex: runtime.ragIndex,
          embeddingModel: selection.model,
        };
      },
    });
  } finally {
    // The index remains open only for the selected Dev Assistant visit.
    runtime?.ragIndex.close();
  }
};

/** Validated settings shared by both interactive entry points to the RAG index. */
interface RagRuntimeConfig {
  readonly embeddingModel: string;
  readonly databasePath: string;
  readonly topK: number;
  readonly separator: string;
  readonly extension: string;
  readonly targetChunkSize: number;
  readonly chunkSizeTolerance: number;
}

/** Shared embedding, index, ingestion and retrieval services for one RAG session. */
interface RagRuntime {
  readonly ragIndex: SqliteRagIndex;
  readonly ingestion: IngestRagUseCase;
  readonly ragContext: RagContextService;
}

/**
 * Reads all RAG settings lazily when a RAG-backed menu option is entered.
 *
 * @returns Current validated fixed-corpus and shared-index configuration.
 */
function readRagRuntimeConfig(): RagRuntimeConfig {
  return {
    embeddingModel: envs.rag.embeddingModel,
    databasePath: envs.database.rag.path,
    topK: envs.rag.topK,
    separator: envs.rag.separator,
    extension: envs.rag.extension,
    targetChunkSize: envs.rag.targetChunkSize,
    chunkSizeTolerance: envs.rag.chunkSizeTolerance,
  };
}

/**
 * Creates the common runtime used by Agentic Loop RAG and Dev Assistant.
 *
 * @param config Validated shared RAG configuration.
 * @param apiKey Required OpenAI credential read at feature entry.
 * @param embeddingModel Selected model compatible with the shared index.
 * @returns Shared index, corpus ingestion and query retrieval services.
 */
function createRagRuntime(
  config: RagRuntimeConfig,
  apiKey: string,
  embeddingModel: string,
  usageLimiter: LlmUsageLimiterService = limiter,
): RagRuntime {
  const embeddingClient = createOpenAiEmbeddingClient({
    apiKey,
    embeddingModel,
    dependencies: { limiter: usageLimiter, tracker },
  });
  const ragIndex = new SqliteRagIndex(
    resolve(projectRoot, config.databasePath),
    embeddingModel,
  );
  try {
    const corpusReader = new FixedRagCorpusReader(
      resolve(projectRoot, 'data/rag/sample_docs'),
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
      embeddingModel,
    );
    const ragContext = new RagContextService(
      ragIndex,
      embeddingClient,
      config.topK,
    );
    return { ragIndex, ingestion, ragContext };
  } catch (error) {
    // Close the connection when later runtime composition fails.
    ragIndex.close();
    throw error;
  }
}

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
    runDevAssistant,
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
