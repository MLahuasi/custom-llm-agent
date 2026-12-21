import type {
  DevAssistantIssueDraft,
  DevAssistantIssuePersistencePort,
} from '../../../../src/application/index.js';
import {
  CREATE_ISSUE_DEFINITION,
  CreateIssueAction,
  createIssueBinding,
  createToolBinding,
} from '../../../../src/application/services/tools/index.js';
import type { DevAssistantInteractionPort, LlmToolCall } from '../../../../src/application/index.js';
import { DEV_ASSISTANT_ERROR_CODES } from '../../../../src/shared/index.js';
import { describe, expect, it, vi } from 'vitest';

/** Composes create_issue with the production binding and generic adapter. */
function composeCreateIssueTool(
  options: {
    interaction: Pick<DevAssistantInteractionPort, 'confirmIssue' | 'writeIssueCreated'>;
    persistence: DevAssistantIssuePersistencePort;
  },
) {
  return createToolBinding(
    createIssueBinding({ action: new CreateIssueAction(options) }),
  );
}

/** Creates one valid neutral tool call with caller-supplied issue arguments. */
function createToolCall(
  arguments_: Record<string, unknown>,
  id = 'issue-call',
): LlmToolCall {
  return { id, name: 'create_issue', arguments: arguments_ };
}

/** Creates the required issue fields for a tool invocation. */
function createArguments(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    title: 'Improve startup diagnostics',
    description: 'Document the startup failure and expected behavior.',
    ...overrides,
  };
}

/** Creates an interaction mock with explicit issue-confirmation behavior. */
function createInteraction(
  confirmIssue: DevAssistantInteractionPort['confirmIssue'] = async () => ({
    status: 'confirmed',
  }),
): Pick<DevAssistantInteractionPort, 'confirmIssue' | 'writeIssueCreated'> {
  return {
    confirmIssue: vi.fn(confirmIssue),
    writeIssueCreated: vi.fn(),
  };
}

/** Creates a persistence mock that returns the stable issue receipt. */
function createPersistence(
  saveIssue: DevAssistantIssuePersistencePort['saveIssue'] = async () => ({
    relativePath: 'data/dev-assistant/issues/issue-001.md',
  }),
): DevAssistantIssuePersistencePort {
  return { saveIssue: vi.fn(saveIssue) };
}

describe('create_issue binding', () => {
  it('exposes only the approved issue fields and confirms the complete draft', async () => {
    const interaction = createInteraction();
    const persistence = createPersistence();
    const tool = composeCreateIssueTool({ interaction, persistence });
    const result = JSON.parse(
      (await tool.execute(createToolCall(createArguments({
        labels: ['bug', 'startup'],
        priority: 'high',
      })))) as string,
    ) as { status: string; receipt: { relativePath: string } };

    expect(CREATE_ISSUE_DEFINITION.name).toBe('create_issue');
    expect(CREATE_ISSUE_DEFINITION.inputSchema).toMatchObject({
      required: ['title', 'description'],
      additionalProperties: false,
    });
    expect(
      (CREATE_ISSUE_DEFINITION.inputSchema.properties as Record<string, unknown>)
        .path,
    ).toBeUndefined();
    expect(interaction.confirmIssue).toHaveBeenCalledWith({
      title: 'Improve startup diagnostics',
      description: 'Document the startup failure and expected behavior.',
      labels: ['bug', 'startup'],
      priority: 'high',
    });
    expect(persistence.saveIssue).toHaveBeenCalledWith({
      title: 'Improve startup diagnostics',
      description: 'Document the startup failure and expected behavior.',
      labels: ['bug', 'startup'],
      priority: 'high',
    });
    expect(interaction.writeIssueCreated).toHaveBeenCalledWith({
      relativePath: 'data/dev-assistant/issues/issue-001.md',
    });
    expect(result).toEqual({
      status: 'created',
      receipt: { relativePath: 'data/dev-assistant/issues/issue-001.md' },
    });
  });

  it('uses medium priority by default and never saves a cancelled proposal', async () => {
    const interaction = createInteraction(async () => ({ status: 'cancelled' }));
    const persistence = createPersistence();
    const tool = composeCreateIssueTool({ interaction, persistence });
    const result = JSON.parse(
      (await tool.execute(createToolCall(createArguments()))) as string,
    ) as { status: string };

    expect(interaction.confirmIssue).toHaveBeenCalledWith(
      expect.objectContaining({ priority: 'medium' }),
    );
    expect(persistence.saveIssue).not.toHaveBeenCalled();
    expect(interaction.writeIssueCreated).not.toHaveBeenCalled();
    expect(result).toEqual({ status: 'cancelled' });
  });

  it('rejects invalid fields before requesting user confirmation', async () => {
    const interaction = createInteraction();
    const persistence = createPersistence();
    const tool = composeCreateIssueTool({ interaction, persistence });
    const result = JSON.parse(
      (await tool.execute(createToolCall(createArguments({
        labels: Array.from({ length: 11 }, (_, index) => `label-${index}`),
      })))) as string,
    ) as { status: string; errorSummary: string };

    expect(interaction.confirmIssue).not.toHaveBeenCalled();
    expect(persistence.saveIssue).not.toHaveBeenCalled();
    expect(result.status).toBe('failed');
    expect(result.errorSummary).toBe(
      'Causa: los datos del issue no cumplen los límites permitidos.',
    );
  });

  it('serializes concurrent confirmations and persistence operations', async () => {
    let releaseFirstConfirmation!: (
      result: { status: 'confirmed' },
    ) => void;
    let confirmationCount = 0;
    const interaction = createInteraction(async () => {
      confirmationCount += 1;
      return confirmationCount === 1
        ? new Promise<{ status: 'confirmed' }>((resolve) => {
            releaseFirstConfirmation = resolve;
          })
        : { status: 'confirmed' };
    });
    const persistence = createPersistence();
    const tool = composeCreateIssueTool({ interaction, persistence });

    const first = tool.execute(createToolCall(createArguments(), 'first'));
    const second = tool.execute(createToolCall(createArguments(), 'second'));
    await Promise.resolve();
    await Promise.resolve();

    expect(interaction.confirmIssue).toHaveBeenCalledTimes(1);
    expect(persistence.saveIssue).not.toHaveBeenCalled();

    releaseFirstConfirmation({ status: 'confirmed' });
    await Promise.all([first, second]);

    expect(interaction.confirmIssue).toHaveBeenCalledTimes(2);
    expect(persistence.saveIssue).toHaveBeenCalledTimes(2);
  });

  it('returns a safe typed failure when persistence rejects the issue', async () => {
    const interaction = createInteraction();
    const persistence = createPersistence(async () => {
      throw new Error('secret filesystem detail');
    });
    const tool = composeCreateIssueTool({ interaction, persistence });
    const result = JSON.parse(
      (await tool.execute(createToolCall(createArguments()))) as string,
    ) as { status: string; errorSummary: string };

    expect(result.status).toBe('failed');
    expect(result.errorSummary).toBe(
      'Causa: ocurrió un error inesperado.',
    );
    expect(result.errorSummary).not.toContain('secret');
    expect(interaction.writeIssueCreated).not.toHaveBeenCalled();
  });

  it('preserves the typed draft contract at composition time', () => {
    const draft = {
      title: 'Typed draft',
      description: 'A draft used to assert the issue contract.',
      priority: 'medium',
    } satisfies DevAssistantIssueDraft;

    expect(draft.priority).toBe('medium');
    expect(DEV_ASSISTANT_ERROR_CODES.invalidIssue).toBe(
      'DEV_ASSISTANT_INVALID_ISSUE',
    );
  });
});
