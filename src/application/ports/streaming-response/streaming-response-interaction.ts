import type { LlmSelection } from '../llm/index.js';

/** Provides the user interactions required by the Streaming Response use case. */
export interface StreamingResponseInteractionPort {
  /** Selects the provider and model for the execution.
   *
   * @returns Selected LLM or null when the interaction is cancelled.
   */
  selectLlm(): Promise<LlmSelection | null>;

  /** Requests the question that will be sent to the selected LLM.
   *
   * @returns A non-empty question or null when the interaction is cancelled.
   */
  askQuestion(): Promise<string | null>;

  /** Starts presenting the response before streaming chunks are written.
   *
   * @param question Question being answered by the LLM.
   */
  beginResponse(question: string): void;

  /** Writes one response chunk without transforming or duplicating it.
   *
   * @param chunk Text chunk received from the LLM.
   */
  writeChunk(chunk: string): void;
}
