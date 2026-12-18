import type {
  DevAssistantInteractionPort,
  DevAssistantIssueDraft,
  DevAssistantIssuePersistencePort,
  DevAssistantIssueResult,
} from '../../ports/dev-assistant/index.js';
import type { LlmToolCall, LlmToolDefinition } from '../../ports/llm/index.js';
import type { CustomTool } from './contracts.js';
import {
  devAssistantInvalidIssueError,
  getSafeErrorSummary,
  handleError,
} from '../../../shared/index.js';

/** Neutral schema exposed to a model for proposing a local issue. */
export const CREATE_ISSUE_DEFINITION: LlmToolDefinition = Object.freeze({
  name: 'create_issue',
  description:
    'Propose a local issue. The user must review and confirm the complete issue before it is saved.',
  inputSchema: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Issue title, non-empty and at most 200 characters.',
      },
      description: {
        type: 'string',
        description: 'Issue description, non-empty and at most 8000 characters.',
      },
      labels: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 10,
        description: 'Optional labels, each non-empty and at most 50 characters.',
      },
      priority: {
        type: 'string',
        enum: ['low', 'medium', 'high'],
        default: 'medium',
      },
    },
    required: ['title', 'description'],
    additionalProperties: false,
  },
});

/** Dependencies required to validate, confirm and persist an issue proposal. */
export interface CreateIssueToolOptions {
  /** Shared interaction used to present and confirm issue content. */
  readonly interaction: Pick<
    DevAssistantInteractionPort,
    'confirmIssue' | 'writeIssueCreated'
  >;
  /** Persistence boundary that writes only to the fixed issue directory. */
  readonly persistence: DevAssistantIssuePersistencePort;
}

/** Creates a provider-neutral issue tool with serialized user confirmations.
 *
 * @param options Interaction and persistence dependencies.
 * @returns Custom tool that returns typed created, cancelled or failed results.
 */
export function createIssueTool(options: CreateIssueToolOptions): CustomTool {
  let confirmationQueue: Promise<void> = Promise.resolve();

  return {
    definition: CREATE_ISSUE_DEFINITION,
    execute: (call) => {
      // Serialize each complete confirmation-and-save operation on shared readline.
      const operation = confirmationQueue.then(() =>
        executeIssueProposal(call, options),
      );
      confirmationQueue = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation;
    },
  };
}

/**
 * Validates, confirms and persists one issue proposal, returning a safe JSON result.
 *
 * @param call Neutral tool call containing untrusted model arguments.
 * @param options Interaction and persistence dependencies.
 * @returns JSON-serialized typed result for the model-facing tool response.
 */
async function executeIssueProposal(
  call: LlmToolCall,
  options: CreateIssueToolOptions,
): Promise<string> {
  try {
    // Reject malformed arguments before presenting anything to the user.
    const issue = parseIssueDraft(call.arguments);
    if (issue === null) {
      throw devAssistantInvalidIssueError();
    }

    // Ask for explicit confirmation before crossing the persistence boundary.
    const confirmation = await options.interaction.confirmIssue(issue);
    if (confirmation.status === 'cancelled') {
      return serializeIssueResult({ status: 'cancelled' });
    }

    // Report persistence immediately so a later LLM failure cannot hide the saved file.
    const receipt = await options.persistence.saveIssue(issue);
    options.interaction.writeIssueCreated(receipt);
    return serializeIssueResult({ status: 'created', receipt });
  } catch (error) {
    handleError(error);
    return serializeIssueResult({
      status: 'failed',
      errorSummary: getSafeErrorSummary(error).message,
    });
  }
}

/**
 * Parses model-supplied fields and applies the approved issue constraints.
 *
 * @param value Untrusted argument object supplied by a model.
 * @returns Validated issue draft or null when any field is invalid.
 */
function parseIssueDraft(
  value: Record<string, unknown>,
): DevAssistantIssueDraft | null {
  const allowedKeys = new Set(['title', 'description', 'labels', 'priority']);
  if (Object.keys(value).some((key) => !allowedKeys.has(key))) {
    return null;
  }

  const { title, description } = value;
  const labels = value.labels;
  const priority =
    value.priority === undefined ? 'medium' : value.priority;

  if (
    typeof title !== 'string' ||
    title.trim().length === 0 ||
    title.length > 200 ||
    typeof description !== 'string' ||
    description.trim().length === 0 ||
    description.length > 8000 ||
    (labels !== undefined &&
      (!Array.isArray(labels) ||
        labels.length > 10 ||
        labels.some(
          (label) =>
            typeof label !== 'string' ||
            label.trim().length === 0 ||
            label.length > 50,
        ))) ||
    (priority !== 'low' && priority !== 'medium' && priority !== 'high')
  ) {
    return null;
  }

  return {
    title,
    description,
    ...(labels === undefined ? {} : { labels: labels as string[] }),
    priority,
  };
}

/**
 * Serializes a typed issue outcome into the model-facing tool result.
 *
 * @param result Creation, cancellation or safe failure result.
 * @returns JSON representation of the typed result.
 */
function serializeIssueResult(result: DevAssistantIssueResult): string {
  return JSON.stringify(result);
}
