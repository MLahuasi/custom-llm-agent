import { AppError, ENVIRONMENT_VARIABLES, optionalEnv } from '../../../../shared/index.js';
import type { GuardrailsConfig } from './contracts.js';

/** Default maximum number of guardrail-checked requests in the session window. */
export const DEFAULT_GUARDRAIL_MAX_REQUESTS = 20;

/** Default duration of the guardrail request window in milliseconds. */
export const DEFAULT_GUARDRAIL_WINDOW_MS = 600_000;

/** Default maximum input length accepted by the guardrails sanitizer. */
export const DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH = 8_000;

/**
 * Reads and validates the guardrails configuration from the process environment.
 *
 * @returns The guardrails configuration for the current application session.
 */
export function getGuardrailsConfig(): GuardrailsConfig {
  return {
    maxInputLength: readPositiveInteger(
      ENVIRONMENT_VARIABLES.guardrailMaxInputLength,
      DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH,
    ),
    rateLimit: {
      maxRequest: readPositiveInteger(
        ENVIRONMENT_VARIABLES.guardrailMaxRequests,
        DEFAULT_GUARDRAIL_MAX_REQUESTS,
      ),
      windowMs: readPositiveInteger(
        ENVIRONMENT_VARIABLES.guardrailWindowMs,
        DEFAULT_GUARDRAIL_WINDOW_MS,
      ),
    },
  };
}

/**
 * Reads a positive integer override or returns its safe default.
 *
 * @param name Environment variable containing the optional override.
 * @param fallback Value used when the environment variable is absent or blank.
 * @returns The validated positive integer configuration value.
 */
function readPositiveInteger(name: string, fallback: number): number {
  const value = optionalEnv(name);

  // Use the documented default when no environment override was provided.
  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);

  // Reject values that could create an unsafe or unusable service limit.
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError(
      `The ${name} environment variable is invalid.`,
      'GUARDRAIL_INVALID_CONFIGURATION',
      { context: { variableName: name } },
    );
  }

  return parsed;
}
