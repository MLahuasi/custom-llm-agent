import {
  getGuardrailsConfig,
  getLlmUsageConfig,
  GuardrailsService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from "./application/index.js";
import { SqliteLlmCatalogAdapter } from "./infrastructure/index.js";
import { runMenu } from "./presentation/index.js";
import {
  ENVIRONMENT_VARIABLES,
  loadEnvironment,
  optionalEnv,
} from "./shared/index.js";

loadEnvironment();

const guardrails = new GuardrailsService(getGuardrailsConfig());
const limiter = new LlmUsageLimiterService(getLlmUsageConfig());
const catalog = new SqliteLlmCatalogAdapter(
  optionalEnv(ENVIRONMENT_VARIABLES.llmCatalogDbPath) ?? "data/llm-catalog.sqlite",
);
const tracker = new LlmUsageTrackerService(catalog);

try {
  await runMenu({ guardrails, limiter, tracker });
} finally {
  catalog.close();
}
