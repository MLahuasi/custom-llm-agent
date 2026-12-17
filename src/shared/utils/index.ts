export {
  ENVIRONMENT_VARIABLES,
  type EnvironmentVariableName,
  loadEnvironment,
  optionalEnv,
  requiredEnv,
} from "./environment.js";
export { SUPPORTED_LLM_PROVIDERS } from "./llm-providers.js";
export {
  DEFAULT_LLM_MAX_ITERATIONS,
  DEFAULT_LLM_MAX_TOOL_CALLS,
} from '../config/index.js';
export {
  DEFAULT_RAG_CHUNK_SIZE_TOLERANCE,
  DEFAULT_RAG_DB_PATH,
  DEFAULT_RAG_EMBEDDING_MODEL,
  DEFAULT_RAG_EXTENSION,
  DEFAULT_RAG_SEPARATOR,
  DEFAULT_RAG_TARGET_CHUNK_SIZE,
  DEFAULT_RAG_TOP_K,
} from '../config/index.js';
export {
  RAG_EMBEDDING_DIMENSIONS,
  RAG_SCHEMA_VERSION,
} from './rag-index-contract.js';
