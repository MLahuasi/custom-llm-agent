import type { LlmResponse, LlmSelection } from '../llm/index.js';
import type { GuardrailResult } from '../../services/index.js';
import type { OrchestratedTaskCategory } from './contracts.js';

/** Roles selectable before a dynamic model-selection session begins. */
export type DynamicModelRole =
  | 'router dinámico'
  | `respondedor ${OrchestratedTaskCategory}`;

/** Provides model selection, session input, and routed-response presentation. */
export interface DynamicSelectionInteractionPort {
  /** Selects one model for the announced router or responder role. */
  selectModel(role: DynamicModelRole): Promise<LlmSelection | null>;

  /** Reads one request or command from the interactive session. */
  readInput(): Promise<string | null>;

  /** Displays help after an unknown slash command. */
  showCommands(): void;

  /** Presents the shared Guardrails rejection block. */
  writeGuardrailRejection(guardrail: GuardrailResult): void;

  /** Presents a safe notice such as a provider or router-format failure. */
  writeNotice(message: string): void;

  /** Presents the selected category, model selection, and completed response. */
  writeRoutedResponse(
    category: OrchestratedTaskCategory,
    selection: LlmSelection,
    response: LlmResponse,
  ): void;

  /** Presents usage for one completed call and identifies its role. */
  writeLlmUsage(role: string, response: LlmResponse): void;

  /** Presents global limiter and tracker usage. */
  writeUsage(): void;
}
