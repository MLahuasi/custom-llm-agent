import { describe, expect, it } from 'vitest';
import {
  AppError,
  createProviderError,
  LLM_ERROR_CODES,
} from '../../../../src/shared/index.js';

describe('LLM errors', () => {
  it('normalizes provider status failures using the centralized codes', () => {
    const error = createProviderError(
      Object.assign(new Error('Bearer private-token'), { status: 429 }),
      'openai',
      'request',
    );

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe(LLM_ERROR_CODES.providerRateLimited);
    expect(error.context).toMatchObject({
      provider: 'openai',
      operation: 'request',
      status: 429,
      providerMessage: 'Bearer [redacted]',
    });
  });

  it('uses the centralized stream error code for unknown stream failures', () => {
    const error = createProviderError(
      new Error('Private provider detail.'),
      'gemini',
      'stream',
    );

    expect(error.code).toBe(LLM_ERROR_CODES.streamProviderError);
    expect(error.message).not.toContain('Private provider detail.');
  });

  it('preserves already normalized application errors', () => {
    const original = new AppError('Safe failure.', 'CUSTOM_CODE');

    expect(createProviderError(original, 'ollama', 'request')).toBe(original);
  });
});
