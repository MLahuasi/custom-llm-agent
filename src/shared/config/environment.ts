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
    catalog: { path: string | undefined };
    rag: { path: string | undefined };
  };
  rag: {
    topK: number;
    separator: string | undefined;
    extension: string | undefined;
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
          return readNumber("LLM_MAX_ITERATIONS", 8, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_ITERATIONS"),
          );
        },
        get maxToolCalls() {
          return readNumber("LLM_MAX_TOOL_CALLS", 32, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_TOOL_CALLS"),
          );
        },
      },
      usage: {
        get maxRequests() {
          return readNumber("LLM_MAX_REQUESTS", 20, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_MAX_REQUESTS"),
          );
        },
        get windowMs() {
          return readNumber("LLM_USAGE_WINDOW_MS", 600_000, (value) => Number.isInteger(value) && value >= 1, () =>
            llmInvalidLimitError("LLM_USAGE_WINDOW_MS"),
          );
        },
      },
    },
    guardrails: {
      get maxInputLength() {
        return readNumber("GUARDRAIL_MAX_INPUT_LENGTH", 8_000, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_MAX_INPUT_LENGTH"),
        );
      },
      get maxRequests() {
        return readNumber("GUARDRAIL_MAX_REQUESTS", 20, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_MAX_REQUESTS"),
        );
      },
      get windowMs() {
        return readNumber("GUARDRAIL_WINDOW_MS", 600_000, (value) => Number.isInteger(value) && value >= 1, () =>
          invalidGuardrailConfigurationError("GUARDRAIL_WINDOW_MS"),
        );
      },
    },
    database: {
      catalog: {
        get path() {
          return readOptional("LLM_CATALOG_DB_PATH");
        },
      },
      rag: {
        get path() {
          return readOptional("RAG_DB_PATH");
        },
      },
    },
    rag: {
      get topK() {
        return readNumber("RAG_TOP_K", 5, isPositiveSafeInteger, () =>
          invalidRagConfigurationError("RAG_TOP_K"),
        );
      },
      get separator() {
        return readOptional("RAG_SEPARATOR");
      },
      get extension() {
        return readOptional("RAG_EXTENSION");
      },
      get targetChunkSize() {
        return readNumber("RAG_TARGET_CHUNK_SIZE", 2_000, isPositiveSafeInteger, () =>
          invalidRagConfigurationError("RAG_TARGET_CHUNK_SIZE"),
        );
      },
      get chunkSizeTolerance() {
        return readNumber(
          "RAG_CHUNK_SIZE_TOLERANCE",
          0.1,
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
