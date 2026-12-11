import { AppError } from '../../../shared/index.js';

/** Stable error codes raised by the conversation service. */
export const CONVERSATION_ERROR_CODES = {
  emptyPrompt: 'CONVERSATION_EMPTY_PROMPT',
  invalidConfiguration: 'CONVERSATION_INVALID_CONFIGURATION',
  invalidToolConfiguration: 'CONVERSATION_INVALID_TOOL_CONFIGURATION',
  sendInProgress: 'CONVERSATION_SEND_IN_PROGRESS',
} as const;

/** Union of stable conversation service error codes. */
export type ConversationErrorCode =
  (typeof CONVERSATION_ERROR_CODES)[keyof typeof CONVERSATION_ERROR_CODES];

/** Creates a safe error for a missing or whitespace-only conversation prompt. */
export function emptyConversationPromptError(): AppError {
  return new AppError(
    'A conversation prompt is required.',
    CONVERSATION_ERROR_CODES.emptyPrompt,
  );
}

/** Creates a safe error for an invalid conversation configuration field.
 *
 * @param field Configuration field that failed validation.
 * @returns Application error without exposing configuration values.
 */
export function invalidConversationConfigurationError(field: string): AppError {
  return new AppError(
    'The conversation configuration is invalid.',
    CONVERSATION_ERROR_CODES.invalidConfiguration,
    { context: { field } },
  );
}
