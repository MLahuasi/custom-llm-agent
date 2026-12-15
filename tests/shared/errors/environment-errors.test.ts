import { describe, expect, it } from 'vitest';
import {
  ENVIRONMENT_ERROR_CODES,
  requiredEnvironmentVariableMissingError,
} from '../../../src/shared/errors/index.js';

describe('environment errors', () => {
  it('identifies a missing required variable without containing its value', () => {
    const error = requiredEnvironmentVariableMissingError('API_KEY');

    expect(error.code).toBe(ENVIRONMENT_ERROR_CODES.variableMissing);
    expect(error.message).toContain('API_KEY');
    expect(error.context).toEqual({ variableName: 'API_KEY' });
  });
});
