import { AppError, ENVIRONMENT_VARIABLES, optionalEnv } from '../../../../shared/index.js';
import type { LlmUsageLimiterOptions } from './contracts.js';

/** Default maximum number of LLM requests allowed in the rolling window. */
export const DEFAULT_LLM_MAX_REQUESTS = 20;

/** Default LLM usage rolling-window duration in milliseconds. */
export const DEFAULT_LLM_USAGE_WINDOW_MS = 600_000;

/**
 * Reads and validates the LLM usage limiter configuration from the environment.
 *
 * @returns The LLM usage limiter configuration for the current session.
 */
export function getLlmUsageConfig(): LlmUsageLimiterOptions {
  return {
    maxRequests: readPositiveInteger(
      ENVIRONMENT_VARIABLES.llmMaxRequests,
      DEFAULT_LLM_MAX_REQUESTS,
    ),
    windowMs: readPositiveInteger(
      ENVIRONMENT_VARIABLES.llmUsageWindowMs,
      DEFAULT_LLM_USAGE_WINDOW_MS,
    ),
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
      'LLM_USAGE_INVALID_CONFIGURATION',
      { context: { variableName: name } },
    );
  }

  return parsed;
}
