import { AppError } from './app-error.js';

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

/** Creates a safe error for a missing or whitespace-only conversation prompt.
 *
 * @returns Application error with a stable conversation code.
 */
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

/** Creates a safe error for an incomplete per-turn tools configuration.
 *
 * @returns Application error with a stable conversation code.
 */
export function invalidConversationToolConfigurationError(): AppError {
  return new AppError(
    'Tools and their executor must be configured together.',
    CONVERSATION_ERROR_CODES.invalidToolConfiguration,
  );
}

/** Creates a safe error when a conversation operation is already in progress.
 *
 * @returns Application error with a stable conversation code.
 */
export function conversationSendInProgressError(): AppError {
  return new AppError(
    'A conversation turn is already in progress.',
    CONVERSATION_ERROR_CODES.sendInProgress,
  );
}
