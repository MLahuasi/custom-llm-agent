import type { LlmResponse, LlmSelection } from '../llm/index.js';
import type { GuardrailResult } from '../../services/index.js';

/** Roles selectable before an automatic-evaluation session begins. */
export type EvaluationModelRole = 'respondedor de Bilbo' | 'evaluador';

/** Provides model selection, session input, and safe evaluation presentation. */
export interface EvaluationInteractionPort {
  /** Selects one model for the announced evaluation role. */
  selectModel(role: EvaluationModelRole): Promise<LlmSelection | null>;

  /** Displays Bilbo's session greeting.
   *
   * @param greeting Greeting text defined by the application use case.
   */
  showGreeting(greeting: string): void;

  /** Reads one question or command from the interactive session. */
  readInput(): Promise<string | null>;

  /** Displays command help after an unknown slash command. */
  showCommands(): void;

  /** Presents a safe notice such as a provider failure or correction status. */
  writeNotice(message: string): void;

  /** Presents the shared Guardrails rejection block. */
  writeGuardrailRejection(guardrail: GuardrailResult): void;

  /** Presents a response only after its evaluation outcome is known. */
  writeResponse(response: LlmResponse, corrected: boolean): void;

  /** Presents usage for one completed call and identifies its role. */
  writeLlmUsage(role: string, response: LlmResponse): void;

  /** Presents global limiter and tracker usage. */
  writeUsage(): void;
}
