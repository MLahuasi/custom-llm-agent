import { describe, expect, it } from 'vitest';
import * as errorExports from '../../../src/shared/errors/index.js';

describe('shared errors barrel', () => {
  it('exposes the central error type, handler, and safe summary', () => {
    expect(errorExports.AppError).toBeTypeOf('function');
    expect(errorExports.handleError).toBeTypeOf('function');
    expect(errorExports.getSafeErrorSummary).toBeTypeOf('function');
  });

  it('exposes code catalogs for every error family', () => {
    expect(errorExports.CLI_ERROR_CODES).toBeDefined();
    expect(errorExports.CONVERSATION_ERROR_CODES).toBeDefined();
    expect(errorExports.CSV_ERROR_CODES).toBeDefined();
    expect(errorExports.CUSTOM_TOOL_ERROR_CODES).toBeDefined();
    expect(errorExports.DEV_ASSISTANT_ERROR_CODES).toBeDefined();
    expect(errorExports.ENVIRONMENT_ERROR_CODES).toBeDefined();
    expect(errorExports.FILE_ERROR_CODES).toBeDefined();
    expect(errorExports.GUARDRAIL_ERROR_CODES).toBeDefined();
    expect(errorExports.LLM_ERROR_CODES).toBeDefined();
    expect(errorExports.SQLITE_ERROR_CODES).toBeDefined();
  });
});
