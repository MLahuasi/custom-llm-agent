import type {
  DevAssistantIssueDraft,
  DevAssistantIssuePersistencePort,
  DevAssistantIssueResult,
  DevAssistantInteractionPort,
} from '../../../ports/dev-assistant/index.js';

/** Dependencies for confirming and persisting a proposed issue. */
export interface CreateIssueActionDependencies {
  /** Interaction used to review the complete draft and report its receipt. */
  readonly interaction: Pick<
    DevAssistantInteractionPort,
    'confirmIssue' | 'writeIssueCreated'
  >;
  /** Persistence boundary for the fixed local issue directory. */
  readonly persistence: DevAssistantIssuePersistencePort;
}

/** Typed draft accepted by the create_issue action. */
export type CreateIssueArguments = DevAssistantIssueDraft;

/** Typed outcomes emitted by the create_issue action. */
export type CreateIssueResult = DevAssistantIssueResult;

/** Options for composing the create_issue tool binding. */
export interface CreateIssueToolOptions extends CreateIssueActionDependencies {}
