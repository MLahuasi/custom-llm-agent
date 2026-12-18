import { describe, expect, it } from 'vitest';
import {
  AppError,
  DEV_ASSISTANT_ERROR_CODES,
  devAssistantInvalidIssueError,
  devAssistantIssueAlreadyExistsError,
  devAssistantIssuePathRejectedError,
  devAssistantIssuePersistenceFailedError,
  getSafeErrorSummary,
} from '../../../src/shared/index.js';

describe('Dev Assistant errors', () => {
  it('creates errors with stable codes and safe messages', () => {
    expect(devAssistantInvalidIssueError()).toMatchObject({
      code: DEV_ASSISTANT_ERROR_CODES.invalidIssue,
    });
    expect(devAssistantIssuePathRejectedError()).toMatchObject({
      code: DEV_ASSISTANT_ERROR_CODES.issuePathRejected,
    });
    expect(devAssistantIssueAlreadyExistsError()).toMatchObject({
      code: DEV_ASSISTANT_ERROR_CODES.issueAlreadyExists,
    });
  });

  it('retains a persistence failure as its cause without exposing it', () => {
    const cause = new Error('private filesystem details');
    const error = devAssistantIssuePersistenceFailedError(cause);

    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe(DEV_ASSISTANT_ERROR_CODES.issuePersistenceFailed);
    expect(error.cause).toBe(cause);
    expect(getSafeErrorSummary(error)).toEqual({
      code: DEV_ASSISTANT_ERROR_CODES.issuePersistenceFailed,
      message: 'Causa: no se pudo guardar el issue local.',
    });
  });
});
