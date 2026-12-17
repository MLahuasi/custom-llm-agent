import type { LlmMessage, LlmSelection } from '../llm/index.js';
import type { ConversationStats } from '../../services/conversation/index.js';
import type { GuardrailResult } from '../../services/index.js';
import type { RagIngestResult, RagSearchResult } from '../rag/index.js';

/** Provides the user interactions required by the Agentic Loop RAG use case. */
export interface AgenticLoopRagInteractionPort {
  /** Selects an OpenAI embedding model for retrieval and index creation.
   *
   * @returns Selected OpenAI embedding model or null when selection is cancelled.
   */
  selectEmbeddingModel(): Promise<LlmSelection | null>;

  /** Selects one OpenAI chat model for the complete session.
   *
   * @returns Selected OpenAI model or null when selection is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;

  /** Requests the next input line from the user.
   *
   * @returns Input line or null when the interaction is closed.
   */
  readInput(): Promise<string | null>;

  /** Announces commands available during the RAG session. */
  showCommands(): void;

  /** Displays a compact command reminder after a completed answer. */
  showTurnCommands(): void;

  /** Starts presenting a response after sources are shown and before streaming.
   *
   * @param question Sanitized question being answered.
   */
  beginResponse(question: string): void;

  /** Presents the retrieved chunks' filenames and sections.
   *
   * @param results Search results in nearest-first order.
   */
  writeSources(results: readonly RagSearchResult[]): void;

  /** Writes one response chunk exactly once.
   *
   * @param chunk Text chunk received from the LLM.
   */
  writeChunk(chunk: string): void;

  /** Presents a safe informational or recoverable failure notice.
   *
   * @param message Safe notice selected by the application flow.
   */
  writeNotice(message: string): void;

  /** Presents the complete safe rejection block for a Guardrails decision.
   *
   * @param guardrail Rejected prompt details from the shared Guardrails service.
   */
  writeGuardrailRejection(guardrail: GuardrailResult): void;

  /** Presents a successfully completed full-corpus ingestion summary.
   *
   * @param result Counts returned by the ingestion use case.
   */
  writeIngestResult(result: RagIngestResult): void;

  /** Presents local conversation statistics.
   *
   * @param stats Defensive statistics view from the conversation service.
   */
  writeStats(stats: ConversationStats): void;

  /** Presents sanitized questions and confirmed answers from conversation history.
   *
   * @param history Defensive copy of completed user/assistant messages.
   */
  writeHistory(history: readonly LlmMessage[]): void;

  /** Presents process-wide usage from the shared limiter and tracker. */
  writeUsage(): void;

  /** Presents the final local conversation summary when the user exits.
   *
   * @param stats Final statistics for the current session.
   */
  writeSummary(stats: ConversationStats): void;
}
