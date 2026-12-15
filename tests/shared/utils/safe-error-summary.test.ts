import { describe, expect, it } from 'vitest';
import {
  AppError,
  getSafeErrorSummary,
  LLM_ERROR_CODES,
} from '../../../src/shared/index.js';

describe('getSafeErrorSummary', () => {
  it('maps known application error codes to reusable safe messages', () => {
    const error = new AppError(
      'Internal source path must not be shown.',
      'SOURCE_FILE_UNAVAILABLE',
      { cause: new Error('C:\\private\\workspace\\secret.cs') },
    );

    expect(getSafeErrorSummary(error)).toEqual({
      message: 'Causa: no se pudo leer el archivo de ejemplo.',
      code: 'SOURCE_FILE_UNAVAILABLE',
    });
  });

  it('does not expose unknown error details', () => {
    const summary = getSafeErrorSummary(
      new Error('Bearer secret-token must not be shown.'),
    );

    expect(summary).toEqual({
      message: 'Causa: ocurrió un error inesperado.',
    });
    expect(summary.message).not.toContain('secret-token');
  });

  it('uses a centralized fallback code when the caller identifies the operation', () => {
    const summary = getSafeErrorSummary(
      new Error('Internal stream detail.'),
      LLM_ERROR_CODES.streamProviderError,
    );

    expect(summary).toEqual({
      message: 'Causa: el proveedor no pudo iniciar o completar la respuesta.',
      code: LLM_ERROR_CODES.streamProviderError,
    });
    expect(summary.message).not.toContain('Internal stream detail.');
  });
});
