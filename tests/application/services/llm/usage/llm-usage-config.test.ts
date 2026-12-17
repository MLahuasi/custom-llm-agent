import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LLM_MAX_REQUESTS,
  DEFAULT_LLM_USAGE_WINDOW_MS,
} from '../../../../../src/application/index.js';
import { AppError, envs } from '../../../../../src/shared/index.js';

afterEach(() => {
  delete process.env.LLM_MAX_REQUESTS;
  delete process.env.LLM_USAGE_WINDOW_MS;
});

describe('LLM usage configuration', () => {
  it('uses the documented defaults', () => {
    expect(envs.llm.usage).toEqual({
      maxRequests: DEFAULT_LLM_MAX_REQUESTS,
      windowMs: DEFAULT_LLM_USAGE_WINDOW_MS,
    });
  });

  it('reads positive request and window overrides', () => {
    process.env.LLM_MAX_REQUESTS = '5';
    process.env.LLM_USAGE_WINDOW_MS = '30000';

    expect(envs.llm.usage).toEqual({ maxRequests: 5, windowMs: 30000 });
  });

  it('rejects an invalid window safely', () => {
    process.env.LLM_USAGE_WINDOW_MS = '-1';

    expect(() => envs.llm.usage.windowMs).toThrowError(AppError);
    expect(() => envs.llm.usage.windowMs).toThrowError(
      'El límite configurado para LLM no es válido.',
    );
    expect(() => envs.llm.usage.windowMs).toThrowError(
      expect.objectContaining({
        code: 'LLM_INVALID_LIMIT',
        context: { variableName: 'LLM_USAGE_WINDOW_MS' },
      }),
    );
  });
});
