import type { LlmResponse, LlmSelection, LlmUsage } from '../llm/index.js';
import type { ConversationStats } from '../../services/conversation/index.js';
import type { GuardrailResult } from '../../services/index.js';

/** Lists the development tasks available from the Dev Assistant submenu. */
export const DEV_ASSISTANT_SCENARIOS = [
  'code-exploration',
  'documentation-search',
  'multi-tool-task',
  'issue-recording',
] as const;

/** Identifies one independent Dev Assistant task. */
export type DevAssistantScenario = (typeof DEV_ASSISTANT_SCENARIOS)[number];

/** Contains the validated content proposed for a local issue. */
export interface DevAssistantIssueDraft {
  /** Non-empty issue title of at most 200 characters. */
  readonly title: string;
  /** Non-empty issue description of at most 8000 characters. */
  readonly description: string;
  /** Optional labels, each non-empty and at most 50 characters. */
  readonly labels?: readonly string[];
  /** Issue priority selected from the supported priority values. */
  readonly priority: 'low' | 'medium' | 'high';
}

/** Identifies a successfully persisted issue without exposing its storage path. */
export interface DevAssistantIssueReceipt {
  /** Project-relative path of the newly created issue file. */
  readonly relativePath: string;
}

/** Persists a confirmed issue in the application's approved issue directory. */
export interface DevAssistantIssuePersistencePort {
  /** Creates one issue without accepting a model-supplied destination.
   *
   * @param issue Validated issue draft confirmed by the user.
   * @returns Receipt containing the project-relative path.
   */
  saveIssue(issue: DevAssistantIssueDraft): Promise<DevAssistantIssueReceipt>;
}

/** Describes the outcome of asking the user to confirm an issue draft. */
export type DevAssistantIssueConfirmationResult =
  | { readonly status: 'confirmed' }
  | { readonly status: 'cancelled' };

/** Describes the outcome of a requested local issue creation. */
export type DevAssistantIssueResult =
  | {
      readonly status: 'created';
      readonly receipt: DevAssistantIssueReceipt;
    }
  | { readonly status: 'cancelled' }
  | {
      readonly status: 'failed';
      readonly errorSummary: string;
    };

/** Describes the outcome of one independent Dev Assistant scenario. */
export type DevAssistantScenarioResult =
  | {
      readonly status: 'completed';
      readonly scenario: DevAssistantScenario;
      readonly response: LlmResponse;
      readonly stats: ConversationStats;
    }
  | {
      readonly status: 'rejected';
      readonly scenario: DevAssistantScenario;
      readonly guardrail: GuardrailResult;
    }
  | {
      readonly status: 'cancelled';
      readonly scenario?: DevAssistantScenario;
    }
  | {
      readonly status: 'failed';
      readonly scenario: DevAssistantScenario;
      readonly errorSummary: string;
    };

/** Provides the user interactions required by the Dev Assistant use cases. */
export interface DevAssistantInteractionPort {
  /** Selects an embedding model for the active Dev Assistant session.
   *
   * @returns Selected model or null when selection is cancelled.
   */
  selectEmbeddingModel(): Promise<LlmSelection | null>;

  /** Selects a chat model for one scenario execution.
   *
   * @param scenario Scenario whose task will use the selected model.
   * @returns Selected model or null when selection is cancelled.
   */
  selectLlm(scenario: DevAssistantScenario): Promise<LlmSelection | null>;

  /** Requests the free-form question for one scenario execution.
   *
   * @returns User question or null when the interaction is closed.
   */
  askQuestion(): Promise<string | null>;

  /** Presents a scenario's name and instructions before its execution.
   *
   * @param scenario Scenario to introduce.
   */
  showScenario(scenario: DevAssistantScenario): void;

  /** Writes one streamed response chunk exactly once.
   *
   * @param chunk Text chunk received from the LLM.
   */
  writeChunk(chunk: string): void;

  /** Presents a safe informational or recoverable failure notice.
   *
   * @param message Safe notice selected by the application flow.
   */
  writeNotice(message: string): void;

  /** Presents the shared Guardrails rejection details.
   *
   * @param guardrail Rejected prompt details from the Guardrails service.
   */
  writeGuardrailRejection(guardrail: GuardrailResult): void;

  /** Requests explicit confirmation for the complete issue draft.
   *
   * @param issue Validated issue content to present for confirmation.
   * @returns Confirmation or cancellation from the user.
   */
  confirmIssue(
    issue: DevAssistantIssueDraft,
  ): Promise<DevAssistantIssueConfirmationResult>;

  /** Announces the relative path of a newly persisted issue.
   *
   * @param receipt Receipt returned by the persistence port.
   */
  writeIssueCreated(receipt: DevAssistantIssueReceipt): void;

  /** Presents the names of tools used during a completed task.
   *
   * @param names Tool names returned by the LLM response.
   */
  writeToolsUsed(names: readonly string[]): void;

  /** Presents local statistics for a completed task.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  writeStats(stats: ConversationStats): void;

  /** Presents metrics for one completed LLM call.
   *
   * @param usage Normalized usage returned by the LLM adapter.
   */
  writeLlmUsage(usage: LlmUsage): void;

  /** Presents process-wide usage from the shared limiter and tracker. */
  writeUsage(): void;
}
