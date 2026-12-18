import type { LlmResponse, LlmSelection } from '../llm/index.js';
import type { GuardrailResult } from '../../services/index.js';

/** Identifies a task category selected by the dynamic model router. */
export type OrchestratedTaskCategory = 'general' | 'code' | 'reasoning';

/** Associates a stable comparison identifier with its selected model. */
export interface ComparisonCompetitor {
  readonly id: string;
  readonly selection: LlmSelection;
}

/** Holds the model selections needed to execute a comparison. */
export interface ComparisonModelSelections {
  readonly questionGenerator: LlmSelection;
  readonly competitors: readonly ComparisonCompetitor[];
  readonly judge: LlmSelection;
}

/** Holds the responder and evaluator selections for automatic evaluation. */
export interface EvaluationModelSelections {
  readonly responder: LlmSelection;
  readonly evaluator: LlmSelection;
}

/** Holds the router and category-specific responder selections. */
export interface DynamicModelSelections {
  readonly router: LlmSelection;
  readonly responders: Readonly<
    Record<OrchestratedTaskCategory, LlmSelection>
  >;
}

/** Represents one competitor's validated position in a comparison ranking. */
export interface ComparisonRankingEntry {
  readonly competitorId: string;
  readonly rank: number;
}

/** Represents a complete ranking returned by the comparison judge. */
export interface ComparisonRanking {
  readonly ranking: readonly ComparisonRankingEntry[];
}

/** Represents a valid automatic-evaluation decision from the evaluator. */
export interface AutomaticEvaluation {
  readonly is_acceptable: boolean;
  readonly feedback: string;
}

/** Represents a successful or failed competitor call without losing its ID. */
export type ComparisonCompetitorResult =
  | {
      readonly status: 'completed';
      readonly competitor: ComparisonCompetitor;
      readonly response: LlmResponse;
    }
  | {
      readonly status: 'failed';
      readonly competitor: ComparisonCompetitor;
      readonly errorSummary: string;
      readonly guardrail?: GuardrailResult;
    };
