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
      { context },
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'El proveedor rechazó la solicitud por un problema de autenticación o permisos.',
      LLM_ERROR_CODES.providerAuthenticationError,
      { context },
    );
  }

  if (status === 404) {
    return new AppError(
      'El proveedor no encontró el modelo seleccionado.',
      LLM_ERROR_CODES.providerModelNotFound,
      { context },
    );
  }

  if (status === 408 || status === 409 || status === 429) {
    return new AppError(
      'El proveedor rechazó temporalmente la solicitud por límite de uso o disponibilidad.',
      LLM_ERROR_CODES.providerRateLimited,
      { context },
    );
  }

  if (status !== undefined && status >= 500) {
    return new AppError(
      'El proveedor no está disponible temporalmente.',
      LLM_ERROR_CODES.providerUnavailable,
      { context },
    );
  }

  return new AppError(
    operation === 'stream'
      ? 'El proveedor no pudo iniciar o completar el streaming.'
      : 'El proveedor no pudo completar la solicitud.',
    operation === 'stream'
      ? LLM_ERROR_CODES.streamProviderError
      : LLM_ERROR_CODES.providerError,
    { context },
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
