import dotenv from "dotenv";
import { requiredEnvironmentVariableMissingError } from '../errors/index.js';

/** Names of environment variables consumed by the application. */
export const ENVIRONMENT_VARIABLES = {
  anthropicApiKey: "ANTHROPIC_API_KEY",
  geminiApiKey: "GEMINI_API_KEY",
  openAiApiKey: "OPENAI_API_KEY",
  openAiEmbeddingModel: "OPENAI_EMBEDDING_MODEL",
  groqApiKey: "GROQ_API_KEY",
  ollamaBaseUrl: "OLLAMA_BASE_URL",
  ollamaApiKey: "OLLAMA_API_KEY",
  context7ApiKey: "CONTEXT7_API_KEY",
  llmMaxIterations: "LLM_MAX_ITERATIONS",
  llmMaxToolCalls: "LLM_MAX_TOOL_CALLS",
  guardrailMaxInputLength: "GUARDRAIL_MAX_INPUT_LENGTH",
  guardrailMaxRequests: "GUARDRAIL_MAX_REQUESTS",
  guardrailWindowMs: "GUARDRAIL_WINDOW_MS",
  llmMaxRequests: "LLM_MAX_REQUESTS",
  llmUsageWindowMs: "LLM_USAGE_WINDOW_MS",
  llmCatalogDbPath: "LLM_CATALOG_DB_PATH",
  ragDatabasePath: "RAG_DB_PATH",
  ragTopK: "RAG_TOP_K",
  ragSeparator: "RAG_SEPARATOR",
  ragExtension: "RAG_EXTENSION",
  ragTargetChunkSize: "RAG_TARGET_CHUNK_SIZE",
  ragChunkSizeTolerance: "RAG_CHUNK_SIZE_TOLERANCE",
  appEnvironment: "APP_ENV",
} as const;

export type EnvironmentVariableName = string;

/** Loads local environment variables without overriding process values. */
export function loadEnvironment(path = ".env"): void {
  // Load the selected environment file while preserving explicitly provided values.
  dotenv.config({
    path,
    override: false,
    quiet: true,
  });
}

/** Reads an optional environment variable and ignores blank values.
 *
 * @param name Environment variable name to read.
 * @returns The trimmed value, or undefined when it is absent or blank.
 */
export function optionalEnv(name: EnvironmentVariableName): string | undefined {
  // Normalize whitespace so blank configuration behaves like an absent value.
  const value = process.env[name]?.trim();

  return value || undefined;
}

/** Reads a required environment variable or raises a safe application error.
 *
 * @param name Environment variable name that must be present.
 * @returns The trimmed, non-blank environment value.
 */
export function requiredEnv(name: EnvironmentVariableName): string {
  const value = optionalEnv(name);

  // Reject missing credentials or configuration without exposing their values.
  if (!value) {
    throw requiredEnvironmentVariableMissingError(name);
  }

  return value;
}
