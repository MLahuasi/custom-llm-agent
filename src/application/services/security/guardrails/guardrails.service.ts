import { INJECTION_PATTERNS } from './injection-patterns.js';
import type {
  GuardrailResult,
  GuardrailsConfig,
} from './contracts.js';
import type { InjectionPattern } from './injection-patterns.js';
import { AppError } from '../../../../shared/index.js';

/** Applies input sanitization and heuristic prompt-injection guardrails. */
export class GuardrailsService {
  private requestTimestamps: number[] = [];
  private readonly patterns: readonly InjectionPattern[];

  /** Creates a guardrail service with the configured input policies.
   *
   * @param config Limits used for sanitization and request validation.
   * @param additionalPatterns Optional patterns added to the built-in catalogue.
   */
  public constructor(
    private readonly config: GuardrailsConfig,
    additionalPatterns: readonly InjectionPattern[] = [],
  ) {
    const patterns = [...INJECTION_PATTERNS, ...additionalPatterns];

    // Validate the complete catalogue before making it available for checks.
    this.validatePatternIds(patterns);
    this.patterns = patterns;
  }

  /** Sanitizes, inspects, and rate-limits one input.
   *
   * @param input Original user-provided text.
   * @param maxInputLength Optional per-call character ceiling; defaults to the shared configuration.
   * @returns Structured result containing the sanitized text and policy status.
   */
  public checkInput(
    input: string,
    maxInputLength = this.config.maxInputLength,
  ): GuardrailResult {
    // Allow one use case to set its own input ceiling without changing the
    // shared service configuration or its request-rate accounting.
    const sanitized = this.sanitizeInput(input, maxInputLength);
    const injectionCheck = this.detectPromptInjection(sanitized);

    // Reject prompt-injection patterns before consuming the safe-input quota.
    if (injectionCheck.detected) {
      return {
        safe: false,
        sanitized,
        code: 'PROMPT_INJECTION_DETECTED',
        patternId: injectionCheck.patternId,
        reason:
          'Tu mensaje contiene patrones que intentan modificar el comportamiento del asistente.\n' +
          'Por favor reformula tu pregunta',
      };
    }

    // Apply the in-memory request limit only after the input is safe.
    if (!this.checkRateLimit()) {
      return {
        safe: false,
        sanitized,
        code: 'GUARDRAIL_RATE_LIMIT_EXCEEDED',
        reason:
          `Se alcanzó el límite de solicitudes. ` +
          `Intenta nuevamente dentro de ${this.window} segundos.`,
      };
    }

    return { safe: true, sanitized };
  }

  /** Removes unsafe control characters and truncates oversized input.
   *
   * @param input Original user-provided text.
   * @param maxInputLength Optional per-call character ceiling; defaults to the shared configuration.
   * @returns Sanitized text that preserves readable content where possible.
   */
  public sanitizeInput(
    input: string,
    maxInputLength = this.config.maxInputLength,
  ): string {
    // Reject invalid per-call limits before sanitizing or truncating input.
    if (!Number.isInteger(maxInputLength) || maxInputLength <= 0) {
      throw new AppError(
        'The guardrails input length is invalid.',
        'GUARDRAIL_INVALID_CONFIGURATION',
      );
    }

    // Remove unsafe controls and collapse excessive line breaks.
    let result = input
      .replace(/\0/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[\x00-\x08\x0B-\x1F\x7F]/g, '');

    // Append the existing truncation marker when the configured limit is exceeded.
    if (result.length > maxInputLength) {
      result =
        result.slice(0, maxInputLength) +
        `\nExcedía el límite — cortado a ${maxInputLength} chars`;
    }

    return result;
  }

  /** Returns the first heuristic injection pattern found in the input.
   *
   * @param input Text to inspect for prompt-injection indicators.
   * @returns Detection status and the first matching pattern name when found.
   */
  public detectPromptInjection(input: string): {
    detected: boolean;
    pattern?: string;
    patternId?: string;
  } {
    const canonicalInput = this.canonicalizeInput(input);

    // Normalize each pattern source so accented literals match the same
    // canonical representation as the input.
    for (const pattern of this.patterns) {
      const { name, regex } = pattern;
      const canonicalRegex = new RegExp(
        this.canonicalizeInput(regex.source),
        regex.flags,
      );

      if (canonicalRegex.test(canonicalInput)) {
        return { detected: true, pattern: name, patternId: pattern.id };
      }
    }

    return { detected: false };
  }

  /** Creates the private canonical copy used only for pattern matching.
   *
   * @param input Text whose equivalent Unicode representation is required.
   * @returns Canonical text used exclusively for heuristic comparisons.
   */
  private canonicalizeInput(input: string): string {
    // Normalize compatibility characters, accents, invisible characters, and separators.
    return input
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
      .replace(/[\t\n\r\f\v]+/g, ' ')
      .replace(/[‐‑‒–—―_]+/gu, ' ')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Rejects repeated identifiers in the built-in and custom catalogues.
   *
   * @param patterns Complete pattern catalogue to validate.
   */
  private validatePatternIds(patterns: readonly InjectionPattern[]): void {
    const patternIds = new Set<string>();

    // Stop at the first repeated identifier so construction is deterministic.
    for (const pattern of patterns) {
      if (patternIds.has(pattern.id)) {
        throw new AppError(
          `The guardrail pattern ID is duplicated: ${pattern.id}`,
          'GUARDRAIL_DUPLICATE_PATTERN_ID',
          { context: { patternId: pattern.id } },
        );
      }

      patternIds.add(pattern.id);
    }
  }

  /** Returns the number of requests still available in the current window.
   *
   * @returns Remaining safe-input requests in the active window.
   */
  public get remaining(): number {
    this.removeExpiredRequests(Date.now());

    return Math.max(
      0,
      this.config.rateLimit.maxRequest - this.requestTimestamps.length,
    );
  }

  /** Returns the configured rate-limit window in seconds.
   *
   * @returns Duration of the configured request window in seconds.
   */
  public get window(): number {
    return Math.ceil(this.config.rateLimit.windowMs / 1000);
  }

  /** Clears only the request limiter state. */
  public resetRateLimit(): void {
    this.requestTimestamps = [];
  }

  /** Records a safe request when the active window has capacity.
   *
   * @returns Whether another safe request may be accepted.
   */
  private checkRateLimit(): boolean {
    const now = Date.now();

    // Remove timestamps that no longer belong to the active window.
    this.removeExpiredRequests(now);

    // Reject the request without recording it when capacity is exhausted.
    if (this.requestTimestamps.length >= this.config.rateLimit.maxRequest) {
      return false;
    }

    this.requestTimestamps.push(now);
    return true;
  }

  /** Removes request timestamps that have fallen outside the active window.
   *
   * @param now Current timestamp used as the window reference.
   */
  private removeExpiredRequests(now: number): void {
    const windowStart = now - this.config.rateLimit.windowMs;

    this.requestTimestamps = this.requestTimestamps.filter(
      (timestamp) => timestamp > windowStart,
    );
  }
}

/** Receives formatted guardrail output without depending on a console API. */
export type GuardrailsWriter = (message: string) => void;

/** Controls which optional fields are included in formatted guardrail output. */
export interface GuardrailResultOutputOptions {
  /** Whether the readable sanitized input preview may be written. */
  readonly includeSanitized?: boolean;
}

/** Validates one prompt through an injected guardrails dependency.
 *
 * @param guardrails Reusable guardrails service supplied by the use case.
 * @param input Prompt to sanitize, inspect, and rate-limit.
 * @returns Structured result produced by the guardrails service.
 */
export function validatePrompt(
  guardrails: GuardrailsService,
  input: string,
): GuardrailResult {
  return guardrails.checkInput(input);
}

/** Writes a compact, safe representation of one guardrail result.
 *
 * @param result Structured result returned by a guardrails validation.
 * @param write Output callback supplied by the presentation adapter.
 * @param options Optional controls that prevent presentation code from echoing user input.
 */
export function writeGuardrailResult(
  result: GuardrailResult,
  write: GuardrailsWriter,
  options: GuardrailResultOutputOptions = {},
): void {
  write(`Estado: ${result.safe ? '✅ SEGURO' : '⚠️ BLOQUEADO'}\n`);

  // Include stable policy identifiers when the service rejected the input.
  if (result.code) {
    write(`Código: ${result.code}\n`);
  }

  if (result.patternId) {
    write(`Patrón: ${result.patternId}\n`);
  }

  if (result.reason) {
    write(`Razón: ${preview(result.reason)}\n`);
  }

  // Example reports may show their known inputs, but manual validation must not echo them.
  if (options.includeSanitized !== false && result.sanitized !== '') {
    write(`Sanitizado: ${preview(result.sanitized)}\n`);
  }
}

/** Limits displayed text so output cannot echo an entire prompt.
 *
 * @param value Text to shorten for an alert or informational line.
 * @returns Compact text preview suitable for output.
 */
export function preview(value: string): string {
  // Neutralize terminal/control characters before collapsing display whitespace.
  const compact = value
    .replace(/\u001B\[[0-?]*[ -/]*[@-~]/gu, '')
    .replace(/[\u0000-\u001F\u007F-\u009F]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return compact.length > 120 ? `${compact.slice(0, 117)}...` : compact;
}
