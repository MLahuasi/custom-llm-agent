import type { LlmSelection } from '../llm/index.js';

/** Roles that can be configured before a comparison starts. */
export type ComparisonModelRole =
  | 'pregunta común'
  | `competidor ${number}`
  | 'juez de la comparación';

/** Provides the inputs and model selections needed by the comparison use case. */
export interface ComparisonInteractionPort {
  /** Requests a competitor count from the supported range. */
  selectCompetitorCount(): Promise<number | null>;

  /** Selects one provider and model for the announced comparison role. */
  selectModel(role: ComparisonModelRole): Promise<LlmSelection | null>;

  /** Starts a labelled live response for the current comparison role. */
  writeStreamStart(role: ComparisonModelRole): void;

  /** Writes one provider response chunk without buffering it for presentation. */
  writeStreamChunk(role: ComparisonModelRole, chunk: string): void;

  /** Ends the current live response line after completion or failure. */
  writeStreamEnd(role: ComparisonModelRole): void;
}
