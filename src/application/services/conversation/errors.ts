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
