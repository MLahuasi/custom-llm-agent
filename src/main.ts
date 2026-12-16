import {
  ImportLlmCatalogUseCase,
  getGuardrailsConfig,
  getLlmUsageConfig,
  GuardrailsUseCase,
  GuardrailsService,
  DEFAULT_READ_FILE_MAX_INPUT_LENGTH,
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
} from "./infrastructure/index.js";
import {
  runMenu,
  type LoadedLlmCatalogSnapshot,
} from "./presentation/index.js";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  ENVIRONMENT_VARIABLES,
  loadEnvironment,
  optionalEnv,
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
