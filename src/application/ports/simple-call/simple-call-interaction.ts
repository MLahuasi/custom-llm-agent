import type { LlmSelection } from '../llm/index.js';

/** Provides the user interactions required by the Simple Call use case. */
export interface SimpleCallInteractionPort {
  /** Selects the provider and model for the execution.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;

  /** Requests the prompt that will be sent to the selected LLM.
   *
   * @returns A non-empty question or null when the interaction is cancelled.
   */
  askQuestion(): Promise<string | null>;
}
