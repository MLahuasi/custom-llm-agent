import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH,
  DEFAULT_GUARDRAIL_MAX_REQUESTS,
  DEFAULT_GUARDRAIL_WINDOW_MS,
  getGuardrailsConfig,
} from '../../../../src/application/index.js';
import { AppError } from '../../../../src/shared/index.js';

afterEach(() => {
  delete process.env.GUARDRAIL_MAX_INPUT_LENGTH;
  delete process.env.GUARDRAIL_MAX_REQUESTS;
  delete process.env.GUARDRAIL_WINDOW_MS;
});

describe('guardrails configuration', () => {
  it('uses the documented defaults', () => {
    const config = getGuardrailsConfig();

    expect(config.maxInputLength).toBe(DEFAULT_GUARDRAIL_MAX_INPUT_LENGTH);
    expect(config.rateLimit).toEqual({
      maxRequest: DEFAULT_GUARDRAIL_MAX_REQUESTS,
      windowMs: DEFAULT_GUARDRAIL_WINDOW_MS,
    });
  });

  it('reads a positive input length override', () => {
    process.env.GUARDRAIL_MAX_INPUT_LENGTH = '1200';

    expect(getGuardrailsConfig().maxInputLength).toBe(1200);
  });

  it('reads positive guardrail rate-limit overrides independently', () => {
    process.env.GUARDRAIL_MAX_REQUESTS = '5';
    process.env.GUARDRAIL_WINDOW_MS = '30000';

    expect(getGuardrailsConfig().rateLimit).toEqual({
      maxRequest: 5,
      windowMs: 30_000,
    });
  });

  it('rejects an invalid input length safely', () => {
    process.env.GUARDRAIL_MAX_INPUT_LENGTH = '0';

    expect(() => getGuardrailsConfig()).toThrowError(AppError);
    expect(() => getGuardrailsConfig()).toThrowError(
      'La configuración de Guardrails no es válida.',
    );
  });

  it.each([
    ['GUARDRAIL_MAX_REQUESTS', '0'],
    ['GUARDRAIL_WINDOW_MS', '-1'],
  ])('rejects invalid guardrail rate-limit variable %s', (name, value) => {
    process.env[name] = value;

    expect(() => getGuardrailsConfig()).toThrowError(AppError);
    expect(() => getGuardrailsConfig()).toThrowError(
      'La configuración de Guardrails no es válida.',
    );
    expect(() => getGuardrailsConfig()).toThrowError(
      expect.objectContaining({
        code: 'GUARDRAIL_INVALID_CONFIGURATION',
        context: { variableName: name },
      }),
    );
  });
});
