import dotenv from "dotenv";
import env from "env-var";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  invalidGuardrailConfigurationError,
  invalidRagConfigurationError,
  llmInvalidLimitError,
  requiredEnvironmentVariableMissingError,
} from "../errors/index.js";

/** Default execution limits used by all LLM provider adapters. */
export const DEFAULT_LLM_MAX_ITERATIONS = 8;
export const DEFAULT_LLM_MAX_TOOL_CALLS = 32;
/** Default LLM usage limit and rolling-window duration. */
export const DEFAULT_LLM_MAX_REQUESTS = 20;
export const DEFAULT_LLM_USAGE_WINDOW_MS = 600_000;
/** Default Guardrails request limits and maximum inspected input length. */
export const DEFAULT_GUARDRAIL_MAX_REQUESTS = 20;
export const DEFAULT_GUARDRAIL_WINDOW_MS = 600_000;
export const DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH = 8_000;
/** Default local SQLite catalog path. */
export const DEFAULT_LLM_CATALOG_DB_PATH = "data/llm-catalog.sqlite";
/** Default embedding model for supported RAG operations. */
export const DEFAULT_RAG_EMBEDDING_MODEL = "text-embedding-3-small";
/** Default relative SQLite path for the RAG index. */
export const DEFAULT_RAG_DB_PATH = "data/rag/rag-vectors.sqlite";
/** Default maximum number of chunks retrieved for a question. */
export const DEFAULT_RAG_TOP_K = 5;
/** Default Markdown heading separator used by the corpus reader. */
export const DEFAULT_RAG_SEPARATOR = "##";
/** Default source-file extension accepted by the RAG corpus. */
export const DEFAULT_RAG_EXTENSION = ".md";
/** Default target chunk size in characters. */
export const DEFAULT_RAG_TARGET_CHUNK_SIZE = 2_000;
/** Default allowed chunk-size tolerance as a fraction of the target. */
export const DEFAULT_RAG_CHUNK_SIZE_TOLERANCE = 0.1;

/** Resolves the project root from this module in both source and compiled layouts. */
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../");

/**
 * Loads the project environment file without overriding process-provided values.
 *
 * @param path Optional environment path retained until existing entry points migrate.
 */
export function loadEnvironment(path = resolve(PROJECT_ROOT, ".env")): void {
  // Use a stable project-root path so command working directories do not affect configuration.
  dotenv.config({
    path,
    override: false,
    quiet: true,
  });
}

/** Names and groups of environment values consumed by the application. */
export interface EnvironmentConfig {
  app: {
    environment: string | undefined;
  };
  providers: {
    anthropic: { apiKey: string | undefined };
    gemini: { apiKey: string | undefined };
    openai: {
      apiKey: string | undefined;
      requiredApiKey: string;
      embeddingModel: string | undefined;
    };
    groq: { apiKey: string | undefined };
    ollama: {
      baseUrl: string | undefined;
      apiKey: string | undefined;
    };
  };
  llm: {
    execution: {
      maxIterations: number;
      maxToolCalls: number;
    };
    usage: {
      maxRequests: number;
      windowMs: number;
    };
  };
  guardrails: {
    maxInputLength: number;
    maxRequests: number;
    windowMs: number;
  };
  database: {
    catalog: { path: string };
    rag: { path: string };
  };
  rag: {
    embeddingModel: typeof DEFAULT_RAG_EMBEDDING_MODEL;
    topK: number;
    separator: typeof DEFAULT_RAG_SEPARATOR;
    extension: typeof DEFAULT_RAG_EXTENSION;
    targetChunkSize: number;
    chunkSizeTolerance: number;
  };
}

/** Lazily reads one environment variable and treats blank values as absent. */
function readOptional(name: string): string | undefined {
  // Keep env-var's lookup behavior while avoiding its stricter type conversions and logging.
  const value = env
    .from(process.env, undefined, () => undefined)
    .get(name)
    .default("")
    .asString()
    .trim();
  return value || undefined;
}

/**
 * Reads a numeric override using the application's existing Number conversion rules.
 *
 * @param name Environment variable to read.
 * @param fallback Default used when the value is absent or blank.
 * @param validate Validation predicate for the numeric value.
 * @param onInvalid Creates a safe application error for invalid input.
 * @returns The validated numeric value.
 */
function readNumber(
  name: string,
  fallback: number,
  validate: (value: number) => boolean,
  onInvalid: () => Error,
): number {
  const raw = readOptional(name);
  if (raw === undefined) {
    return fallback;
  }

  const value = Number(raw);
  if (!validate(value)) {
    throw onInvalid();
  }

  return value;
}

/** Creates a lazily evaluated view of the application's environment configuration. */
function createEnvironmentConfig(): EnvironmentConfig {
  return {
    app: {
      get environment() {
        return readOptional("APP_ENV");
      },
    },
    providers: {
      anthropic: {
        get apiKey() {
          return readOptional("ANTHROPIC_API_KEY");
        },
      },
      gemini: {
        get apiKey() {
          return readOptional("GEMINI_API_KEY");
        },
      },
      openai: {
        get apiKey() {
          return readOptional("OPENAI_API_KEY");
        },
        get requiredApiKey() {
          return readRequired("OPENAI_API_KEY");
        },
        get embeddingModel() {
          return readOptional("OPENAI_EMBEDDING_MODEL");
        },
      },
      groq: {
        get apiKey() {
          return readOptional("GROQ_API_KEY");
        },
      },
      ollama: {
        get baseUrl() {
          return readOptional("OLLAMA_BASE_URL");
        },
        get apiKey() {
          return readOptional("OLLAMA_API_KEY");
        },
      },
    },
    llm: {
      execution: {
        get maxIterations() {
          return readNumber("LLM_MAX_ITERATIONS", DEFAULT_LLM_MAX_ITERATIONS, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_ITERATIONS"),
          );
        },
        get maxToolCalls() {
          return readNumber("LLM_MAX_TOOL_CALLS", DEFAULT_LLM_MAX_TOOL_CALLS, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_TOOL_CALLS"),
          );
        },
      },
      usage: {
        get maxRequests() {
          return readNumber("LLM_MAX_REQUESTS", DEFAULT_LLM_MAX_REQUESTS, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_REQUESTS"),
          );
        },
        get windowMs() {
          return readNumber("LLM_USAGE_WINDOW_MS", DEFAULT_LLM_USAGE_WINDOW_MS, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_USAGE_WINDOW_MS"),
          );
        },
      },
    },
    guardrails: {
      get maxInputLength() {
        return readNumber("GUARDRAIL_MAX_INPUT_LENGTH", DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_MAX_INPUT_LENGTH"),
        );
      },
      get maxRequests() {
        return readNumber("GUARDRAIL_MAX_REQUESTS", DEFAULT_GUARDRAIL_MAX_REQUESTS, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_MAX_REQUESTS"),
        );
      },
      get windowMs() {
        return readNumber("GUARDRAIL_WINDOW_MS", DEFAULT_GUARDRAIL_WINDOW_MS, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_WINDOW_MS"),
        );
      },
    },
    database: {
      catalog: {
        get path() {
          return readOptional("LLM_CATALOG_DB_PATH") ?? DEFAULT_LLM_CATALOG_DB_PATH;
        },
      },
      rag: {
        get path() {
          return readOptional("RAG_DB_PATH") ?? DEFAULT_RAG_DB_PATH;
        },
      },
    },
    rag: {
      get embeddingModel(): typeof DEFAULT_RAG_EMBEDDING_MODEL {
        const model = readOptional("OPENAI_EMBEDDING_MODEL") ?? DEFAULT_RAG_EMBEDDING_MODEL;
        if (model !== DEFAULT_RAG_EMBEDDING_MODEL) {
          throw invalidRagConfigurationError();
        }
        return DEFAULT_RAG_EMBEDDING_MODEL;
      },
      get topK() {
        return readNumber("RAG_TOP_K", DEFAULT_RAG_TOP_K, isPositiveSafeInteger, () =>
          invalidRagConfigurationError("RAG_TOP_K"),
        );
      },
      get separator(): typeof DEFAULT_RAG_SEPARATOR {
        const separator = readOptional("RAG_SEPARATOR") ?? DEFAULT_RAG_SEPARATOR;
        if (separator !== DEFAULT_RAG_SEPARATOR) {
          throw invalidRagConfigurationError();
        }
        return DEFAULT_RAG_SEPARATOR;
      },
      get extension(): typeof DEFAULT_RAG_EXTENSION {
        const extension = readOptional("RAG_EXTENSION") ?? DEFAULT_RAG_EXTENSION;
        if (extension !== DEFAULT_RAG_EXTENSION) {
          throw invalidRagConfigurationError();
        }
        return DEFAULT_RAG_EXTENSION;
      },
      get targetChunkSize() {
        return readNumber("RAG_TARGET_CHUNK_SIZE", DEFAULT_RAG_TARGET_CHUNK_SIZE, isPositiveSafeInteger, () =>
          invalidRagConfigurationError("RAG_TARGET_CHUNK_SIZE"),
        );
      },
      get chunkSizeTolerance() {
        return readNumber(
          "RAG_CHUNK_SIZE_TOLERANCE",
          DEFAULT_RAG_CHUNK_SIZE_TOLERANCE,
          (value) => Number.isFinite(value) && value >= 0 && value <= 1,
          () => invalidRagConfigurationError("RAG_CHUNK_SIZE_TOLERANCE"),
        );
      },
    },
  };
}

/**
 * Reads a required environment value or raises a safe application error.
 *
 * @param name Environment variable that must be set.
 * @returns The trimmed environment value.
 */
function readRequired(name: string): string {
  const value = readOptional(name);
  if (value === undefined) {
    throw requiredEnvironmentVariableMissingError(name);
  }

  return value;
}

/**
 * Determines whether a numeric value is a positive safe integer.
 *
 * @param value Value to validate.
 * @returns Whether the value is a positive safe integer.
 */
function isPositiveSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1;
}

/** Lazily evaluated environment configuration grouped by responsibility. */
export const envs = createEnvironmentConfig();
