import { describe, expect, it } from 'vitest';
import { DEV_ASSISTANT_SCENARIOS } from '../../../../src/application/ports/dev-assistant/index.js';
import type {
  DevAssistantIssueDraft,
  DevAssistantIssueResult,
  DevAssistantScenarioResult,
} from '../../../../src/application/ports/dev-assistant/index.js';

describe('Dev Assistant port contracts', () => {
  it('exposes the four approved independent scenarios', () => {
    expect(DEV_ASSISTANT_SCENARIOS).toEqual([
      'code-exploration',
      'documentation-search',
      'multi-tool-task',
      'issue-recording',
    ]);
  });

  it('models issue and scenario outcomes as explicit result variants', () => {
    const issueDraft = {
      title: 'Improve startup diagnostics',
      description: 'Report a safe startup diagnostic.',
      labels: ['maintenance'],
      priority: 'medium',
    } satisfies DevAssistantIssueDraft;
    const issueResult = {
      status: 'cancelled',
    } satisfies DevAssistantIssueResult;
    const scenarioResult = {
      status: 'cancelled',
      scenario: 'issue-recording',
    } satisfies DevAssistantScenarioResult;

    expect(issueDraft.priority).toBe('medium');
    expect(issueResult.status).toBe('cancelled');
    expect(scenarioResult.status).toBe('cancelled');
  });
});
