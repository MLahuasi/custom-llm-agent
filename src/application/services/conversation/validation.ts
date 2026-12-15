import type {
  ConversationOptions,
  ConversationTurnOptions,
} from './contracts.js';
import {
  emptyConversationPromptError,
  invalidConversationConfigurationError,
  invalidConversationToolConfigurationError,
} from '../../../shared/index.js';

const CONVERSATION_LIMIT_FIELDS = [
  'maxTokens',
  'maxTokensTools',
  'maxIterations',
  'maxToolCalls',
] as const satisfies readonly (keyof ConversationOptions)[];

/** Validates the optional immutable configuration for a conversation.
 *
 * @param options Configuration to validate.
 * @throws AppError when a configured value has an invalid type or value.
 */
export function validateConversationOptions(
  options: ConversationOptions | undefined,
): void {
  if (options === undefined) {
    return;
  }

  // Reject malformed runtime input before inspecting individual configuration fields.
  if (typeof options !== 'object' || options === null) {
    throw invalidConversationConfigurationError('options');
  }

  if (
    'systemPrompt' in options &&
    options.systemPrompt !== undefined &&
    typeof options.systemPrompt !== 'string'
  ) {
    throw invalidConversationConfigurationError('systemPrompt');
  }

  // Every configured limit must be a finite positive integer.
  for (const field of CONVERSATION_LIMIT_FIELDS) {
    const value = options[field];

    if (
      value !== undefined &&
      (!Number.isInteger(value) || value <= 0)
    ) {
      throw invalidConversationConfigurationError(field);
    }
  }
}

/** Validates a turn prompt without including its contents in an error.
 *
 * @param prompt Prompt supplied for the next conversation turn.
 * @throws AppError when the prompt is empty or contains only whitespace.
 */
export function validateConversationPrompt(prompt: string): void {
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    throw emptyConversationPromptError();
  }
}

/** Validates that tools and their executor are provided as a complete pair.
 *
 * @param options Per-turn options to validate.
 * @throws AppError when only one tools capability is provided.
 */
export function validateConversationTurnOptions(
  options: ConversationTurnOptions | undefined,
): void {
  if (options === undefined) {
    return;
  }

  const hasTools = options.tools !== undefined;
  const hasToolExecutor = options.toolExecutor !== undefined;

  if (hasTools !== hasToolExecutor) {
    throw invalidConversationToolConfigurationError();
  }
}
