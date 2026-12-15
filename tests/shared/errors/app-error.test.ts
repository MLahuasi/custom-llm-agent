import { describe, expect, it } from 'vitest';
import { AppError } from '../../../src/shared/errors/app-error.js';

describe('AppError', () => {
  it('retains its stable code, context, and original cause', () => {
    const cause = new Error('private detail');
    const context = { field: 'model' };
    const error = new AppError('Safe message.', 'TEST_ERROR', {
      cause,
      context,
    });

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('AppError');
    expect(error.message).toBe('Safe message.');
    expect(error.code).toBe('TEST_ERROR');
    expect(error.context).toBe(context);
    expect(error.cause).toBe(cause);
  });

  it('supports omitted optional metadata', () => {
    const error = new AppError('Safe message.', 'TEST_ERROR');

    expect(error.context).toBeUndefined();
    expect(error.cause).toBeUndefined();
  });
});
