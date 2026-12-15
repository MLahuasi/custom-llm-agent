import { describe, expect, it } from 'vitest';
import {
  CSV_ERROR_CODES,
  csvInvalidHeadersError,
  csvInvalidRowError,
  csvParseFailedError,
  csvReadFailedError,
} from '../../../src/shared/errors/index.js';

describe('CSV errors', () => {
  it('normalizes read and parse failures while retaining their causes', () => {
    const cause = new Error('private filesystem details');
    expect(csvReadFailedError(cause, '/private/catalog.csv')).toMatchObject({
      code: CSV_ERROR_CODES.readFailed,
      cause,
      context: { filePath: '/private/catalog.csv' },
    });
    expect(csvReadFailedError(cause).context).toBeUndefined();
    expect(csvParseFailedError(cause)).toMatchObject({
      code: CSV_ERROR_CODES.parseFailed,
      cause,
    });
  });

  it('records invalid header and row metadata without CSV contents', () => {
    expect(csvInvalidHeadersError(['provider', 'model'])).toMatchObject({
      code: CSV_ERROR_CODES.invalidHeaders,
      context: { expectedHeaders: ['provider', 'model'] },
    });
    expect(csvInvalidRowError(4, 'price')).toMatchObject({
      code: CSV_ERROR_CODES.invalidRow,
      context: { lineNumber: 4, field: 'price' },
    });
  });
});
