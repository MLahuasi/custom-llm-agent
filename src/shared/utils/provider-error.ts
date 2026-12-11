import { AppError } from './app-error.js';

/**
 * Normalizes provider failures while keeping implementation details out of callers.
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
      'LLM_PROVIDER_INVALID_REQUEST',
      { context },
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'El proveedor rechazó la solicitud por un problema de autenticación o permisos.',
      'LLM_PROVIDER_AUTHENTICATION_ERROR',
      { context },
    );
  }

  if (status === 404) {
    return new AppError(
      'El proveedor no encontró el modelo seleccionado.',
      'LLM_PROVIDER_MODEL_NOT_FOUND',
      { context },
    );
  }

  if (status === 408 || status === 409 || status === 429) {
    return new AppError(
      'El proveedor rechazó temporalmente la solicitud por límite de uso o disponibilidad.',
      'LLM_PROVIDER_RATE_LIMITED',
      { context },
    );
  }

  if (status !== undefined && status >= 500) {
    return new AppError(
      'El proveedor no está disponible temporalmente.',
      'LLM_PROVIDER_UNAVAILABLE',
      { context },
    );
  }

  // Keep this trace intentionally small: provider messages may contain payloads or secrets.
  /* console.error('[LLM unknown provider error]', {
    provider,
    operation,
    errorName: error instanceof Error ? error.name : typeof error,
    status,
    providerMessage,
  }); */

  return new AppError(
    operation === 'stream'
      ? 'El proveedor no pudo iniciar o completar el streaming.'
      : 'El proveedor no pudo completar la solicitud.',
    operation === 'stream' ? 'LLM_STREAM_PROVIDER_ERROR' : 'LLM_PROVIDER_ERROR',
    { context },
  );
}

/**
 * Reads an SDK HTTP status without retaining or logging its error payload.
 * @param error Unknown provider error.
 * @returns HTTP status when available.
 */
function readProviderStatus(error: unknown): number | undefined {
  if (
    error !== null
    && typeof error === 'object'
    && 'status' in error
    && typeof error.status === 'number'
  ) {
    return error.status;
  }

  return undefined;
}

/**
 * Extracts the provider explanation while removing common credential patterns.
 * @param error Unknown provider error.
 * @returns Safe provider message when available.
 */
function readProviderMessage(error: unknown): string | undefined {
  if (error === null || typeof error !== 'object') {
    return undefined;
  }

  const providerError = 'error' in error ? error.error : undefined;
  const nestedMessage =
    providerError !== null
    && typeof providerError === 'object'
    && 'message' in providerError
    && typeof providerError.message === 'string'
      ? providerError.message
      : undefined;
  const directMessage = error instanceof Error ? error.message : undefined;
  const message = nestedMessage ?? directMessage;
  if (message === undefined || message.trim().length === 0) {
    return undefined;
  }

  return message
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
    .replace(/(?:api[_-]?key|token|secret)\s*[:=]\s*[^\s,;]+/gi, 'credential=[redacted]')
    .slice(0, 500);
}
