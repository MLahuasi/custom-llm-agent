export {
  AppError,
  type AppErrorContext,
  type AppErrorOptions,
} from './app-error.js';
export { handleError } from './error-handler.js';
export {
  CONVERSATION_ERROR_CODES,
  conversationSendInProgressError,
  emptyConversationPromptError,
  invalidConversationConfigurationError,
  invalidConversationToolConfigurationError,
} from './conversation-errors.js';
export type { ConversationErrorCode } from './conversation-errors.js';
import type { CsvErrorCode } from './csv-errors.js';
import type { SqliteErrorCode } from './sqlite-errors.js';

export {
  CLI_ERROR_CODES,
  catalogImportUsageMessage,
  cliInputUnavailableMessage,
  cliInvalidOptionMessage,
  llmCatalogImportFailedMessage,
  llmCatalogPreviewRejectedMessage,
  llmCatalogSourceRejectedMessage,
  cliMenuReadFailedMessage,
  cliOperationFailedMessage,
  cliOperationUnavailableMessage,
  incompleteConfigurationError,
  invalidModelTypeError,
  modelNotAvailableError,
  providerNotEnabledError,
  selectionUnavailableError,
} from './cli-errors.js';
export type { CliErrorCode } from './cli-errors.js';
export {
  CUSTOM_TOOL_ERROR_CODES,
  customToolDuplicateNameError,
  customToolInvalidArgumentsError,
  customToolInvalidConfigurationError,
  customToolPathRejectedError,
} from './custom-tool-errors.js';
export type { CustomToolErrorCode } from './custom-tool-errors.js';
export {
  FILE_ERROR_CODES,
  readFileConfigurationInvalidError,
  sourceFileEmptyError,
  sourceFileUnavailableError,
} from './file-errors.js';
export type { FileErrorCode } from './file-errors.js';
export {
  ENVIRONMENT_ERROR_CODES,
  requiredEnvironmentVariableMissingError,
} from './environment-errors.js';
export type { EnvironmentErrorCode } from './environment-errors.js';
export {
  GUARDRAIL_ERROR_CODES,
  duplicateGuardrailPatternIdError,
  guardrailInputTooLongReason,
  guardrailRateLimitExceededReason,
  invalidGuardrailConfigurationError,
  promptInjectionDetectedReason,
} from './guardrail-errors.js';
export type { GuardrailErrorCode } from './guardrail-errors.js';
export {
  LLM_ERROR_CODES,
  createProviderError,
  embeddingInvalidInputError,
  embeddingInvalidResponseError,
  embeddingModelNotConfiguredError,
  embeddingProviderError,
  llmEmptyResponseError,
  llmInvalidConfigurationError,
  llmInvalidLimitError,
  llmInvalidResponseError,
  llmMaxIterationsExceededError,
  llmMaxToolCallsExceededError,
  llmProviderResponseIncompleteError,
  llmStreamProviderError,
  llmUsageLimitExceededError,
} from './llm-errors.js';
export type { LlmErrorCode } from './llm-errors.js';
export {
  CSV_ERROR_CODES,
  csvInvalidHeadersError,
  csvInvalidRowError,
  csvParseFailedError,
  csvReadFailedError,
} from './csv-errors.js';
export type { CsvErrorCode } from './csv-errors.js';
export {
  SQLITE_ERROR_CODES,
  sqliteDuplicateModelError,
  sqliteInvalidPriceError,
  sqliteInvalidSnapshotError,
  sqliteSchemaUnsupportedError,
  sqliteSeedReadFailedError,
} from './sqlite-errors.js';
export type { SqliteErrorCode } from './sqlite-errors.js';
export {
  RAG_ERROR_CODES,
  invalidRagConfigurationError,
  ragCorpusEmptyError,
  ragCorpusUnavailableError,
  ragIndexIncompatibleError,
  ragIndexUnavailableError,
  ragInvalidEmbeddingError,
} from './rag-errors.js';
export type { RagErrorCode } from './rag-errors.js';
export {
  DEV_ASSISTANT_ERROR_CODES,
  devAssistantInvalidIssueError,
  devAssistantIssueAlreadyExistsError,
  devAssistantIssuePathRejectedError,
  devAssistantIssuePersistenceFailedError,
} from './dev-assistant-errors.js';
export type { DevAssistantErrorCode } from './dev-assistant-errors.js';
export {
  getSafeErrorSummary,
  type SafeErrorSummary,
} from './safe-error-summary.js';
/** Union of all stable LLM catalog error codes. */
export type LlmCatalogErrorCode = CsvErrorCode | SqliteErrorCode;
