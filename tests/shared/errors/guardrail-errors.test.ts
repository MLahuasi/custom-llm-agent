import { describe, expect, it } from 'vitest';
import {
  duplicateGuardrailPatternIdError,
  guardrailInputTooLongReason,
  guardrailRateLimitExceededReason,
  GUARDRAIL_ERROR_CODES,
  invalidGuardrailConfigurationError,
  promptInjectionDetectedReason,
} from '../../../src/shared/errors/index.js';

describe('guardrail errors and rejection messages', () => {
  it('creates stable configuration and duplicate-pattern errors', () => {
    expect(invalidGuardrailConfigurationError().code).toBe(
      GUARDRAIL_ERROR_CODES.invalidConfiguration,
    );
    expect(invalidGuardrailConfigurationError('MAX_INPUT').context).toEqual({
      variableName: 'MAX_INPUT',
    });
    expect(duplicateGuardrailPatternIdError('custom.pattern')).toMatchObject({
      code: GUARDRAIL_ERROR_CODES.duplicatePatternId,
      context: { patternId: 'custom.pattern' },
    });
  });

  it('returns reusable reasons for guardrail rejections', () => {
    expect(promptInjectionDetectedReason()).toContain('reformula');
    expect(guardrailRateLimitExceededReason(12)).toContain('12 segundos');
    expect(guardrailInputTooLongReason()).toContain('límite configurado');
  });
});
