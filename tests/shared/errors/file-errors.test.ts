import { describe, expect, it } from 'vitest';
import {
  FILE_ERROR_CODES,
  readFileConfigurationInvalidError,
  sourceFileEmptyError,
  sourceFileUnavailableError,
} from '../../../src/shared/errors/index.js';

describe('file errors', () => {
  it('creates stable errors for invalid configuration and empty sources', () => {
    expect(readFileConfigurationInvalidError().code).toBe(
      FILE_ERROR_CODES.invalidConfiguration,
    );
    expect(sourceFileEmptyError().code).toBe(FILE_ERROR_CODES.emptySource);
  });

  it('retains the original cause without exposing filesystem details', () => {
    const cause = new Error('C:\\private\\secret.cs');
    const error = sourceFileUnavailableError(cause);

    expect(error.code).toBe(FILE_ERROR_CODES.sourceUnavailable);
    expect(error.cause).toBe(cause);
    expect(error.message).not.toContain('secret.cs');
  });
});
