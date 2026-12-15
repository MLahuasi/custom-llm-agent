import { AppError } from './app-error.js';
import { FILE_ERROR_CODES } from './file-errors.js';
import { LLM_ERROR_CODES, type LlmErrorCode } from './llm-errors.js';
import { LLM_SELECTION_ERROR_CODES } from './llm-selection-errors.js';

/** Safe error information suitable for reuse by presentation adapters. */
export interface SafeErrorSummary {
  readonly message: string;
  readonly code?: string;
}

const SAFE_ERROR_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  [LLM_ERROR_CODES.providerInvalidRequest]:
    'Causa: el proveedor rechazó los parámetros de la solicitud.',
  [LLM_ERROR_CODES.providerAuthenticationError]:
    'Causa: las credenciales o permisos del proveedor no son válidos.',
  [LLM_ERROR_CODES.providerModelNotFound]:
    'Causa: el modelo seleccionado no está disponible para el proveedor.',
  [LLM_ERROR_CODES.providerRateLimited]:
    'Causa: se alcanzó el límite de uso o la cuota del proveedor.',
  [LLM_ERROR_CODES.providerUnavailable]:
    'Causa: el proveedor no está disponible temporalmente.',
  [LLM_ERROR_CODES.providerError]:
    'Causa: el proveedor no pudo completar la solicitud.',
  [LLM_ERROR_CODES.streamProviderError]:
    'Causa: el proveedor no pudo iniciar o completar la respuesta.',
  [LLM_SELECTION_ERROR_CODES.providerNotEnabled]:
    'Causa: el proveedor seleccionado no está habilitado.',
  [LLM_SELECTION_ERROR_CODES.modelNotAvailable]:
    'Causa: el modelo seleccionado no está disponible.',
  [LLM_SELECTION_ERROR_CODES.invalidModelType]:
    'Causa: el tipo del modelo seleccionado no es compatible.',
  [LLM_SELECTION_ERROR_CODES.incompleteConfiguration]:
    'Causa: la configuración del proveedor está incompleta.',
  [LLM_SELECTION_ERROR_CODES.selectionUnavailable]:
    'Causa: no hay modelos de LLM disponibles para seleccionar.',
  [FILE_ERROR_CODES.invalidConfiguration]:
    'Causa: la configuración del caso de uso no es válida.',
  [FILE_ERROR_CODES.emptySource]:
    'Causa: el archivo de ejemplo está vacío.',
  [FILE_ERROR_CODES.sourceUnavailable]:
    'Causa: no se pudo leer el archivo de ejemplo.',
});

/** Converts an unknown failure into a safe message and optional stable code.
 *
 * @param error Error received from an application or infrastructure operation.
 * @returns User-facing summary that never includes internal exception details.
 */
export function getSafeErrorSummary(
  error: unknown,
  fallbackCode?: LlmErrorCode,
): SafeErrorSummary {
  if (error instanceof AppError) {
    return {
      message:
        SAFE_ERROR_MESSAGES[error.code] ??
        'Causa: la operación no pudo completarse.',
      code: error.code,
    };
  }

  if (fallbackCode !== undefined) {
    return {
      message:
        SAFE_ERROR_MESSAGES[fallbackCode] ??
        'Causa: la operación no pudo completarse.',
      code: fallbackCode,
    };
  }

  return {
    message: 'Causa: ocurrió un error inesperado.',
  };
}
