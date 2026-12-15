import { describe, expect, it } from 'vitest';
import {
  SQLITE_ERROR_CODES,
  sqliteDuplicateModelError,
  sqliteInvalidPriceError,
  sqliteInvalidSnapshotError,
  sqliteSchemaUnsupportedError,
  sqliteSeedReadFailedError,
} from '../../../src/shared/errors/index.js';

describe('SQLite catalog errors', () => {
  it('creates stable errors for duplicate, snapshot, price, and schema failures', () => {
    expect(sqliteDuplicateModelError().code).toBe(
      SQLITE_ERROR_CODES.duplicateModel,
    );
    expect(sqliteDuplicateModelError(8).context).toEqual({ lineNumber: 8 });
    expect(sqliteInvalidSnapshotError().code).toBe(
      SQLITE_ERROR_CODES.invalidSnapshot,
    );
    expect(sqliteInvalidPriceError().code).toBe(
      SQLITE_ERROR_CODES.invalidPrice,
    );
    expect(sqliteSchemaUnsupportedError(4, 3)).toMatchObject({
      code: SQLITE_ERROR_CODES.schemaUnsupported,
      context: { currentVersion: 4, supportedVersion: 3 },
    });
  });

  it('retains seed read causes and optional internal paths', () => {
    const cause = new Error('private filesystem details');
    expect(sqliteSeedReadFailedError(cause, '/private/seed.csv')).toMatchObject({
      code: SQLITE_ERROR_CODES.seedReadFailed,
      cause,
      context: { seedPath: '/private/seed.csv' },
    });
    expect(sqliteSeedReadFailedError(cause).context).toBeUndefined();
  });
});
