/** Result of applying the application's input guardrails. */
export interface GuardrailResult {
  safe: boolean;
  sanitized: string;
  reason?: string;
  code?: GuardrailRejectionCode;
  patternId?: string;
}

/** Stable rejection codes returned by the input guardrail policies. */
export type GuardrailRejectionCode =
  | 'PROMPT_INJECTION_DETECTED'
  | 'GUARDRAIL_RATE_LIMIT_EXCEEDED'
  | 'GUARDRAIL_INPUT_TOO_LONG';

/** Request limit applied during a time window. */
export interface RateLimiterConfig {
  maxRequest: number;
  windowMs: number;
}

/** Configuration used to sanitize and inspect user input. */
export interface GuardrailsConfig {
  maxInputLength: number;
  rateLimit: RateLimiterConfig;
}
