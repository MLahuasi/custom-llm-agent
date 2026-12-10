import type { LlmSelection } from '../llm/index.js';

/** Provides the user interaction required by the System Prompt use case. */
export interface SystemPromptInteractionPort {
  /** Selects the provider and model for the execution.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;
}
