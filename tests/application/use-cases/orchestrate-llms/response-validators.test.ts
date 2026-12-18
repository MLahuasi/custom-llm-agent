import { describe, expect, it } from 'vitest';
import {
  parseAutomaticEvaluation,
  parseComparisonRanking,
  parseOrchestratedTaskCategory,
} from '../../../../src/application/use-cases/orchestrate-llms/index.js';

const competitorIds = ['competitor-1', 'competitor-2', 'competitor-3'];

describe('parseComparisonRanking', () => {
  it('accepts a complete ranking with stable competitor IDs', () => {
    const result = parseComparisonRanking(
      JSON.stringify({
        ranking: [
          { competitorId: 'competitor-2', rank: 1 },
          { competitorId: 'competitor-1', rank: 2 },
          { competitorId: 'competitor-3', rank: 3 },
        ],
      }),
      competitorIds,
    );

    expect(result?.ranking).toHaveLength(3);
    expect(result?.ranking[0]).toEqual({
      competitorId: 'competitor-2',
      rank: 1,
    });
  });

  it.each([
    ['invalid JSON', '{'],
    ['missing ranking', JSON.stringify({ result: [] })],
    [
      'missing competitor',
      JSON.stringify({
        ranking: [{ competitorId: 'competitor-1', rank: 1 }],
      }),
    ],
    [
      'unknown competitor',
      JSON.stringify({
        ranking: [
          { competitorId: 'competitor-1', rank: 1 },
          { competitorId: 'other', rank: 2 },
          { competitorId: 'competitor-3', rank: 3 },
        ],
      }),
    ],
    [
      'duplicate competitor',
      JSON.stringify({
        ranking: [
          { competitorId: 'competitor-1', rank: 1 },
          { competitorId: 'competitor-1', rank: 2 },
          { competitorId: 'competitor-3', rank: 3 },
        ],
      }),
    ],
    [
      'duplicate rank',
      JSON.stringify({
        ranking: [
          { competitorId: 'competitor-1', rank: 1 },
          { competitorId: 'competitor-2', rank: 1 },
          { competitorId: 'competitor-3', rank: 3 },
        ],
      }),
    ],
    [
      'rank outside range',
      JSON.stringify({
        ranking: [
          { competitorId: 'competitor-1', rank: 1 },
          { competitorId: 'competitor-2', rank: 2 },
          { competitorId: 'competitor-3', rank: 4 },
        ],
      }),
    ],
  ])('rejects %s', (_description, response) => {
    expect(parseComparisonRanking(response, competitorIds)).toBeNull();
  });

  it('rejects invalid expected competitor IDs', () => {
    expect(
      parseComparisonRanking(
        JSON.stringify({
          ranking: [{ competitorId: 'competitor-1', rank: 1 }],
        }),
        ['competitor-1', 'competitor-1'],
      ),
    ).toBeNull();
  });
});

describe('parseAutomaticEvaluation', () => {
  it('accepts a boolean decision and string feedback', () => {
    expect(
      parseAutomaticEvaluation(
        JSON.stringify({ is_acceptable: false, feedback: 'Revisar respuesta.' }),
      ),
    ).toEqual({
      is_acceptable: false,
      feedback: 'Revisar respuesta.',
    });
  });

  it.each([
    '{',
    JSON.stringify({ is_acceptable: 'yes', feedback: 'feedback' }),
    JSON.stringify({ is_acceptable: true, feedback: 12 }),
    JSON.stringify([]),
  ])('rejects malformed evaluator output: %s', (response) => {
    expect(parseAutomaticEvaluation(response)).toBeNull();
  });
});

describe('parseOrchestratedTaskCategory', () => {
  it.each(['general', 'code', 'reasoning'] as const)(
    'accepts the %s category',
    (task) => {
      expect(
        parseOrchestratedTaskCategory(JSON.stringify({ task })),
      ).toBe(task);
    },
  );

  it.each([
    '{',
    JSON.stringify({ task: 'other' }),
    JSON.stringify({ category: 'code' }),
    JSON.stringify([]),
  ])('rejects malformed router output: %s', (response) => {
    expect(parseOrchestratedTaskCategory(response)).toBeNull();
  });
});
