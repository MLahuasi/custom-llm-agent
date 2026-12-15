import { describe, expect, it } from 'vitest';
import {
  CONVERSATION_ERROR_CODES,
  conversationSendInProgressError,
  emptyConversationPromptError,
  invalidConversationConfigurationError,
  invalidConversationToolConfigurationError,
} from '../../../src/shared/errors/index.js';

describe('conversation errors', () => {
  it('creates stable errors for conversation validation and concurrency', () => {
    expect(emptyConversationPromptError().code).toBe(
      CONVERSATION_ERROR_CODES.emptyPrompt,
    );
    expect(invalidConversationConfigurationError('maxTurns')).toMatchObject({
      code: CONVERSATION_ERROR_CODES.invalidConfiguration,
      context: { field: 'maxTurns' },
    });
    expect(invalidConversationToolConfigurationError().code).toBe(
      CONVERSATION_ERROR_CODES.invalidToolConfiguration,
    );
    expect(conversationSendInProgressError().code).toBe(
      CONVERSATION_ERROR_CODES.sendInProgress,
    );
  });
});
