import { AppError } from './app-error.js';

/** Stable error codes used by guardrail validation and rejection results. */
export const GUARDRAIL_ERROR_CODES = {
  promptInjectionDetected: 'PROMPT_INJECTION_DETECTED',
  rateLimitExceeded: 'GUARDRAIL_RATE_LIMIT_EXCEEDED',
  inputTooLong: 'GUARDRAIL_INPUT_TOO_LONG',
  invalidConfiguration: 'GUARDRAIL_INVALID_CONFIGURATION',
  duplicatePatternId: 'GUARDRAIL_DUPLICATE_PATTERN_ID',
} as const;

/** Union of stable guardrail error codes. */
export type GuardrailErrorCode =
  (typeof GUARDRAIL_ERROR_CODES)[keyof typeof GUARDRAIL_ERROR_CODES];

/** Creates a safe error when a Guardrails input limit is invalid.
 *
 * @param variableName Optional configuration variable associated with the limit.
 * @returns Application error with the stable guardrail configuration code.
 */
export function invalidGuardrailConfigurationError(
  variableName?: string,
): AppError {
  return new AppError(
    'La configuración de Guardrails no es válida.',
    GUARDRAIL_ERROR_CODES.invalidConfiguration,
    {
      ...(variableName !== undefined
        ? { context: { variableName } }
        : {}),
    },
  );
}

/** Creates a safe error when Guardrails pattern identifiers are duplicated.
 *
 * @param patternId Repeated pattern identifier.
 * @returns Application error with the stable duplicate-pattern code.
 */
export function duplicateGuardrailPatternIdError(
  patternId: string,
): AppError {
  return new AppError(
    'La configuración de Guardrails contiene un identificador de patrón duplicado.',
    GUARDRAIL_ERROR_CODES.duplicatePatternId,
    { context: { patternId } },
  );
}

/** Returns the reusable reason for detecting prompt-injection patterns.
 *
 * @returns Safe user-facing rejection reason.
 */
export function promptInjectionDetectedReason(): string {
  return (
    'Tu mensaje contiene patrones que intentan modificar el comportamiento del asistente.\n' +
    'Por favor reformula tu pregunta'
  );
}

/** Returns the reusable reason for exhausting the Guardrails request limit.
 *
 * @param windowSeconds Seconds remaining in the current rate-limit window.
 * @returns Safe user-facing rejection reason.
 */
export function guardrailRateLimitExceededReason(
  windowSeconds: number,
): string {
  return (
    'Se alcanzó el límite de solicitudes. ' +
    `Intenta nuevamente dentro de ${windowSeconds} segundos.`
  );
}

/** Returns the reusable reason for a prompt exceeding its input limit.
 *
 * @returns Safe user-facing rejection reason.
 */
export function guardrailInputTooLongReason(): string {
  return 'El archivo y la pregunta superan el límite configurado.';
}
