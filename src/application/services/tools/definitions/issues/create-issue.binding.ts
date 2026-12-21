import type { ToolBinding } from '../../executor/contracts.js';
import type {
  CreateIssueArguments,
  CreateIssueResult,
} from '../../actions/issues/contracts.js';
import type { CreateIssueToolOptions } from '../contracts.js';
import { CreateIssueAction, invalidCreateIssueArguments } from '../../actions/issues/create-issue.action.js';
import { CREATE_ISSUE_DEFINITION } from './create-issue.definition.js';
import { isValidIssueDraft } from '../../actions/issues/issue-validation.js';

/**
 * Parses model-supplied fields and applies the approved issue constraints.
 *
 * @param value Untrusted provider argument object.
 * @returns Validated issue draft, or null when any field is invalid.
 */
function parseIssueDraft(
  value: Record<string, unknown>,
): CreateIssueArguments | null {
  const allowedKeys = new Set(['title', 'description', 'labels', 'priority']);
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    return null;
  }

  const issue = {
    title: value.title,
    description: value.description,
    ...(value.labels === undefined ? {} : { labels: value.labels }),
    priority: value.priority === undefined ? 'medium' : value.priority,
  };
  return isValidIssueDraft(issue) ? issue : null;
}

/**
 * Composes issue validation, confirmation action and JSON result adaptation.
 *
 * @param options Interaction and persistence dependencies.
 * @returns Provider-neutral create_issue binding.
 */
export function createIssueBinding(
  options: CreateIssueToolOptions,
): ToolBinding<CreateIssueArguments, CreateIssueResult> {
  return {
    definition: CREATE_ISSUE_DEFINITION,
    action: new CreateIssueAction(options),
    parse: parseIssueDraft,
    invalidArguments: () => JSON.stringify(invalidCreateIssueArguments()),
    serialize: (result) => JSON.stringify(result),
  };
}
