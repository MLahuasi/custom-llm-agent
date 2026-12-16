import type { AppErrorContext } from './app-error.js';
import { AppError } from './app-error.js';

/** Stable error codes used by provider-neutral LLM execution and adapters. */
export const LLM_ERROR_CODES = {
  emptyResponse: 'LLM_EMPTY_RESPONSE',
  invalidLimit: 'LLM_INVALID_LIMIT',
  invalidResponse: 'LLM_INVALID_RESPONSE',
  maxIterationsExceeded: 'LLM_MAX_ITERATIONS_EXCEEDED',
  maxToolCallsExceeded: 'LLM_MAX_TOOL_CALLS_EXCEEDED',
  providerError: 'LLM_PROVIDER_ERROR',
  streamProviderError: 'LLM_STREAM_PROVIDER_ERROR',
  providerInvalidRequest: 'LLM_PROVIDER_INVALID_REQUEST',
  providerAuthenticationError: 'LLM_PROVIDER_AUTHENTICATION_ERROR',
  providerModelNotFound: 'LLM_PROVIDER_MODEL_NOT_FOUND',
  providerRateLimited: 'LLM_PROVIDER_RATE_LIMITED',
  providerUnavailable: 'LLM_PROVIDER_UNAVAILABLE',
  invalidConfiguration: 'LLM_INVALID_CONFIGURATION',
  usageLimitExceeded: 'LLM_USAGE_LIMIT_EXCEEDED',
  embeddingInvalidResponse: 'EMBEDDING_INVALID_RESPONSE',
  embeddingProviderError: 'EMBEDDING_PROVIDER_ERROR',
  embeddingModelNotConfigured: 'EMBEDDING_MODEL_NOT_CONFIGURED',
  embeddingInvalidInput: 'EMBEDDING_INVALID_INPUT',
} as const;

/** Union of stable LLM error codes. */
export type LlmErrorCode =
  (typeof LLM_ERROR_CODES)[keyof typeof LLM_ERROR_CODES];

/** Creates a safe error when an LLM limit configuration is invalid.
 *
 * @param variableName Optional environment variable containing the invalid limit.
 * @returns Application error that does not include the configured value.
 */
export function llmInvalidLimitError(variableName?: string): AppError {
  return new AppError(
    'El límite configurado para LLM no es válido.',
    LLM_ERROR_CODES.invalidLimit,
    {
      ...(variableName !== undefined ? { context: { variableName } } : {}),
    },
  );
}

/** Creates the normalized error for an empty LLM response.
 *
 * @returns Application error with the stable empty-response code.
 */
export function llmEmptyResponseError(): AppError {
  return new AppError(
    'El LLM devolvió una respuesta vacía.',
    LLM_ERROR_CODES.emptyResponse,
  );
}

/** Creates the normalized error for an invalid LLM response.
 *
 * @param context Optional safe metadata describing the invalid response.
 * @returns Application error without provider-specific response details.
 */
export function llmInvalidResponseError(
  context?: AppErrorContext,
): AppError {
  return new AppError(
    'El proveedor LLM devolvió una respuesta no válida.',
    LLM_ERROR_CODES.invalidResponse,
    context !== undefined ? { context } : {},
  );
}

/** Creates the error raised when the LLM iteration limit is exceeded.
 *
 * @param maxIterations Optional configured iteration limit.
 * @returns Application error with the stable iteration-limit code.
 */
export function llmMaxIterationsExceededError(
  maxIterations?: number,
): AppError {
  return new AppError(
    'Se superó el límite de iteraciones del LLM.',
    LLM_ERROR_CODES.maxIterationsExceeded,
    maxIterations !== undefined ? { context: { maxIterations } } : {},
  );
}

/** Creates the error raised when the tool-call limit is exceeded.
 *
 * @param maxToolCalls Optional configured tool-call limit.
 * @returns Application error with the stable tool-call-limit code.
 */
export function llmMaxToolCallsExceededError(
  maxToolCalls?: number,
): AppError {
  return new AppError(
    'Se superó el límite de llamadas a tools.',
    LLM_ERROR_CODES.maxToolCallsExceeded,
    maxToolCalls !== undefined ? { context: { maxToolCalls } } : {},
  );
}

/** Creates the normalized error for an invalid LLM configuration.
 *
 * @param field Optional name of the invalid configuration field.
 * @returns Application error without exposing configuration values.
 */
export function llmInvalidConfigurationError(field?: string): AppError {
  return new AppError(
    'La configuración del LLM no es válida.',
    LLM_ERROR_CODES.invalidConfiguration,
    field !== undefined ? { context: { field } } : {},
  );
}

/** Creates the normalized error for an incomplete provider response.
 *
 * @returns Application error with the stable provider-error code.
 */
export function llmProviderResponseIncompleteError(): AppError {
  return new AppError(
    'El proveedor LLM no completó la respuesta.',
    LLM_ERROR_CODES.providerError,
  );
}

/** Creates the normalized error for an unsuccessful provider stream.
 *
 * @returns Application error with the stable streaming code.
 */
export function llmStreamProviderError(): AppError {
  return new AppError(
    'El proveedor LLM no pudo iniciar o completar la respuesta.',
    LLM_ERROR_CODES.streamProviderError,
  );
}

/** Creates the error raised when the LLM usage request limit is exhausted.
 *
 * @param maxRequests Maximum number of calls allowed in the active window.
 * @param windowMs Duration of the active window in milliseconds.
 * @returns Application error with safe limiter metadata.
 */
export function llmUsageLimitExceededError(
  maxRequests: number,
  windowMs: number,
): AppError {
  return new AppError(
    'Se alcanzó el límite de uso de LLM.',
    LLM_ERROR_CODES.usageLimitExceeded,
    { context: { maxRequests, windowMs } },
  );
}

/** Creates the normalized error for an invalid embedding response.
 *
 * @returns Application error with the stable embedding-response code.
 */
export function embeddingInvalidResponseError(): AppError {
  return new AppError(
    'El proveedor de embeddings devolvió una respuesta no válida.',
    LLM_ERROR_CODES.embeddingInvalidResponse,
  );
}

/** Creates the normalized error for a failed embedding request.
 *
 * @param cause Optional internal provider failure.
 * @returns Application error without provider payload details.
 */
export function embeddingProviderError(cause?: unknown): AppError {
  return new AppError(
    'No se pudo completar la solicitud de embeddings.',
    LLM_ERROR_CODES.embeddingProviderError,
    cause !== undefined ? { cause } : {},
  );
}

/** Creates the error raised when the OpenAI embedding model is not configured.
 *
 * @returns Application error with the stable missing-model code.
 */
export function embeddingModelNotConfiguredError(): AppError {
  return new AppError(
    'El modelo de embeddings no está configurado.',
    LLM_ERROR_CODES.embeddingModelNotConfigured,
  );
}

/** Creates the normalized error for an invalid embedding input.
 *
 * @returns Application error without exposing input text.
 */
export function embeddingInvalidInputError(): AppError {
  return new AppError(
    'La entrada para embeddings no es válida.',
    LLM_ERROR_CODES.embeddingInvalidInput,
  );
}

/**
 * Normalizes provider failures while keeping implementation details out of callers.
 *
 * @param error Unknown provider error.
 * @param provider Provider identifier.
 * @param operation Operation that failed.
 * @returns Safe application error.
 */
export function createProviderError(
  error: unknown,
  provider: string,
  operation: 'request' | 'stream',
): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const status = readProviderStatus(error);
  const providerMessage = readProviderMessage(error);
  const context = {
    provider,
    operation,
    ...(status !== undefined ? { status } : {}),
    ...(providerMessage !== undefined ? { providerMessage } : {}),
  };

  if (status === 400 || status === 422) {
    return new AppError(
      'El proveedor rechazó los parámetros de la solicitud.',
      LLM_ERROR_CODES.providerInvalidRequest,
      { cause: error, context },
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'El proveedor rechazó la solicitud por un problema de autenticación o permisos.',
      LLM_ERROR_CODES.providerAuthenticationError,
      { cause: error, context },
    );
  }

  if (status === 404) {
    return new AppError(
      'El proveedor no encontró el modelo seleccionado.',
      LLM_ERROR_CODES.providerModelNotFound,
      { cause: error, context },
    );
  }

  if (status === 408 || status === 409 || status === 429) {
    return new AppError(
      'El proveedor rechazó temporalmente la solicitud por límite de uso o disponibilidad.',
      LLM_ERROR_CODES.providerRateLimited,
      { cause: error, context },
    );
  }

  if (status !== undefined && status >= 500) {
    return new AppError(
      'El proveedor no está disponible temporalmente.',
      LLM_ERROR_CODES.providerUnavailable,
      { cause: error, context },
    );
  }

  return new AppError(
    operation === 'stream'
      ? 'El proveedor no pudo iniciar o completar el streaming.'
      : 'El proveedor no pudo completar la solicitud.',
    operation === 'stream'
      ? LLM_ERROR_CODES.streamProviderError
      : LLM_ERROR_CODES.providerError,
    { cause: error, context },
  );
}

/**
 * Reads an SDK HTTP status without retaining or logging its error payload.
 *
 * @param error Unknown provider error.
 * @returns HTTP status when available.
 */
function readProviderStatus(error: unknown): number | undefined {
  if (
    error !== null &&
    typeof error === 'object' &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }

  return undefined;
}

/**
 * Extracts the provider explanation while removing common credential patterns.
 *
 * @param error Unknown provider error.
 * @returns Safe provider message when available.
 */
function readProviderMessage(error: unknown): string | undefined {
  if (error === null || typeof error !== 'object') {
    return undefined;
  }

  const providerError = 'error' in error ? error.error : undefined;
  const nestedMessage =
    providerError !== null &&
    typeof providerError === 'object' &&
    'message' in providerError &&
    typeof providerError.message === 'string'
      ? providerError.message
      : undefined;
  const directMessage = error instanceof Error ? error.message : undefined;
  const message = nestedMessage ?? directMessage;
  if (message === undefined || message.trim().length === 0) {
    return undefined;
  }

  return message
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
    .replace(
      /(?:api[_-]?key|token|secret)\s*[:=]\s*[^\s,;]+/gi,
      'credential=[redacted]',
    )
    .slice(0, 500);
}
