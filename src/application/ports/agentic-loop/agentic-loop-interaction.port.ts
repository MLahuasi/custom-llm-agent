import type { LlmMessage, LlmSelection, LlmToolDefinition } from '../llm/index.js';
import type { ConversationStats } from '../../services/conversation/index.js';
import type { GuardrailResult } from '../../services/index.js';

/** Provides the user interactions required by an Agentic Loop session. */
export interface AgenticLoopInteractionPort {
  /** Selects the provider and model for the complete agent session.
   *
   * @returns Selected LLM or null when selection is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;

  /** Requests the next user line from the active session.
   *
   * @returns Input line or null when the interaction is closed.
   */
  readInput(): Promise<string | null>;

  /** Presents the detailed command help at the start of the session. */
  showCommands(): void;

  /** Presents the compact command reminder after a completed turn. */
  showTurnCommands(): void;

  /** Starts presenting a response before its streamed chunks are written.
   *
   * @param question Sanitized question being answered by the LLM.
   */
  beginResponse(question: string): void;

  /** Writes one response chunk without transforming or duplicating it.
   *
   * @param chunk Text chunk received from the LLM.
   */
  writeChunk(chunk: string): void;

  /** Presents a user-facing notice without exposing internal error details.
   *
   * @param message Safe notice selected by the application flow.
   */
  writeNotice(message: string): void;

  /** Presents the complete safe rejection block for a Guardrails decision.
   *
   * @param guardrail Rejected prompt details from the shared Guardrails service.
   */
  writeGuardrailRejection(guardrail: GuardrailResult): void;

  /** Presents local conversation statistics.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  writeStats(stats: ConversationStats): void;

  /** Presents the registered tool definitions.
   *
   * @param definitions Tool definitions exposed to the LLM.
   */
  writeTools(definitions: readonly LlmToolDefinition[]): void;

  /** Presents confirmed conversation messages in chronological order.
   *
   * @param history Defensive view of completed user and assistant messages.
   */
  writeHistory(history: readonly LlmMessage[]): void;

  /** Presents process-wide LLM usage from the shared limiter and tracker. */
  writeUsage(): void;

  /** Presents the final local conversation summary when the user exits.
   *
   * @param stats Final statistics for this agent session.
   */
  writeSummary(stats: ConversationStats): void;
}
