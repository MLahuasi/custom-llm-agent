import type { DevAssistantIssueDraft } from '../../../../ports/dev-assistant/index.js';

/**
 * Checks the shared field constraints for an issue draft at each boundary.
 *
 * @param value Untrusted or previously typed issue data.
 * @returns Whether the value is a complete valid issue draft.
 */
export function isValidIssueDraft(
  value: unknown,
): value is DevAssistantIssueDraft {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('title' in value) ||
    !('description' in value) ||
    !('priority' in value)
  ) {
    return false;
  }

  const issue = value as Record<string, unknown>;
  const { title, description, priority, labels } = issue;

  return (
    typeof title === 'string' &&
    title.trim().length > 0 &&
    title.length <= 200 &&
    typeof description === 'string' &&
    description.trim().length > 0 &&
    description.length <= 8000 &&
    (priority === 'low' || priority === 'medium' || priority === 'high') &&
    (labels === undefined ||
      (Array.isArray(labels) &&
        labels.length <= 10 &&
        labels.every(
          (label) =>
            typeof label === 'string' &&
            label.trim().length > 0 &&
            label.length <= 50,
        )))
  );
}
