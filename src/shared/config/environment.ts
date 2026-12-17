import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
      maxIterations: string | undefined;
      maxToolCalls: string | undefined;
    };
    usage: {
      maxRequests: string | undefined;
      windowMs: string | undefined;
    };
  };
  guardrails: {
    maxInputLength: string | undefined;
    maxRequests: string | undefined;
    windowMs: string | undefined;
  };
  database: {
    catalog: { path: string | undefined };
    rag: { path: string | undefined };
  };
  rag: {
    topK: string | undefined;
    separator: string | undefined;
    extension: string | undefined;
    targetChunkSize: string | undefined;
    chunkSizeTolerance: string | undefined;
  };
}

/** Lazily reads one environment variable and treats blank values as absent. */
function readOptional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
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
          return readOptional("LLM_MAX_ITERATIONS");
        },
        get maxToolCalls() {
          return readOptional("LLM_MAX_TOOL_CALLS");
        },
      },
      usage: {
        get maxRequests() {
          return readOptional("LLM_MAX_REQUESTS");
        },
        get windowMs() {
          return readOptional("LLM_USAGE_WINDOW_MS");
        },
      },
    },
    guardrails: {
      get maxInputLength() {
        return readOptional("GUARDRAIL_MAX_INPUT_LENGTH");
      },
      get maxRequests() {
        return readOptional("GUARDRAIL_MAX_REQUESTS");
      },
      get windowMs() {
        return readOptional("GUARDRAIL_WINDOW_MS");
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
        return readOptional("RAG_TOP_K");
      },
      get separator() {
        return readOptional("RAG_SEPARATOR");
      },
      get extension() {
        return readOptional("RAG_EXTENSION");
      },
      get targetChunkSize() {
        return readOptional("RAG_TARGET_CHUNK_SIZE");
      },
      get chunkSizeTolerance() {
        return readOptional("RAG_CHUNK_SIZE_TOLERANCE");
      },
    },
  };
}

/** Lazily evaluated environment configuration grouped by responsibility. */
export const envs = createEnvironmentConfig();
