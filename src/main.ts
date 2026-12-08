import {
  getGuardrailsConfig,
  getLlmUsageConfig,
  GuardrailsService,
  LlmUsageLimiterService,
  LlmUsageTrackerService,
} from "./application/index.js";
import { runMenu } from "./presentation/index.js";
import { loadEnvironment } from "./shared/index.js";

loadEnvironment();

const guardrails = new GuardrailsService(getGuardrailsConfig());
const limiter = new LlmUsageLimiterService(getLlmUsageConfig());
const tracker = new LlmUsageTrackerService();

await runMenu({ guardrails, limiter, tracker });
