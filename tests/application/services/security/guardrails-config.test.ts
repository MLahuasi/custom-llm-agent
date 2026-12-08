import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH,
  getGuardrailsConfig,
} from '../../../../src/application/index.js';
import { AppError } from '../../../../src/shared/index.js';

afterEach(() => {
  delete process.env.GUARDRAIL_MAX_INPUT_LENGTH;
});

describe('guardrails configuration', () => {
  it('uses the documented defaults', () => {
    const config = getGuardrailsConfig();

    expect(config.maxInputLength).toBe(DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH);
    expect(config.rateLimit).toEqual({ maxRequest: 20, windowMs: 600_000 });
  });

  it('reads a positive input length override', () => {
    process.env.GUARDRAIL_MAX_INPUT_LENGTH = '1200';

    expect(getGuardrailsConfig().maxInputLength).toBe(1200);
  });

  it('rejects an invalid input length safely', () => {
    process.env.GUARDRAIL_MAX_INPUT_LENGTH = '0';

    expect(() => getGuardrailsConfig()).toThrowError(AppError);
    expect(() => getGuardrailsConfig()).toThrowError(
      'The GUARDRAIL_MAX_INPUT_LENGTH environment variable is invalid.',
    );
  });
});
