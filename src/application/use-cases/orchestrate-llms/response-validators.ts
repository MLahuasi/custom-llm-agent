import type {
  AutomaticEvaluation,
  ComparisonRanking,
  OrchestratedTaskCategory,
} from '../../ports/orchestrate-llms/index.js';

/** Parses a judge response and validates every competitor ID and rank. */
export function parseComparisonRanking(
  response: string,
  expectedCompetitorIds: readonly string[],
): ComparisonRanking | null {
  // Reject ambiguous expected IDs before interpreting the judge response.
  if (
    expectedCompetitorIds.length < 2 ||
    new Set(expectedCompetitorIds).size !== expectedCompetitorIds.length
  ) {
    return null;
  }

  const parsed = parseJsonObject(response);
  if (!parsed || !Array.isArray(parsed.ranking)) return null;
  if (parsed.ranking.length !== expectedCompetitorIds.length) return null;

  const seenIds = new Set<string>();
  const seenRanks = new Set<number>();
  const ranking: Array<{ competitorId: string; rank: number }> = [];

  // Validate that the ranking is a complete permutation with consecutive ranks.
  for (const entry of parsed.ranking) {
    if (!isRecord(entry)) return null;
    const { competitorId, rank } = entry;
    if (
      typeof competitorId !== 'string' ||
      !expectedCompetitorIds.includes(competitorId) ||
      typeof rank !== 'number' ||
      !Number.isInteger(rank) ||
      rank < 1 ||
      rank > expectedCompetitorIds.length ||
      seenIds.has(competitorId) ||
      seenRanks.has(rank)
    ) {
      return null;
    }

    seenIds.add(competitorId);
    seenRanks.add(rank);
    ranking.push({ competitorId, rank });
  }

  return { ranking };
}

/** Parses a valid evaluator decision or returns null for malformed output. */
export function parseAutomaticEvaluation(
  response: string,
): AutomaticEvaluation | null {
  const parsed = parseJsonObject(response);
  if (
    !parsed ||
    typeof parsed.is_acceptable !== 'boolean' ||
    typeof parsed.feedback !== 'string'
  ) {
    return null;
  }

  return {
    is_acceptable: parsed.is_acceptable,
    feedback: parsed.feedback,
  };
}

/** Parses one supported task category from the router's JSON response. */
export function parseOrchestratedTaskCategory(
  response: string,
): OrchestratedTaskCategory | null {
  const parsed = parseJsonObject(response);
  if (
    !parsed ||
    (parsed.task !== 'general' &&
      parsed.task !== 'code' &&
      parsed.task !== 'reasoning')
  ) {
    return null;
  }

  return parsed.task;
}

/** Parses a JSON object without exposing parse exceptions to callers. */
function parseJsonObject(value: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Checks whether a JSON value is a non-null, non-array object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
